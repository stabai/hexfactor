/**
 * Hexfactor board generator (product-derived design).
 *
 * Every tile from C onward is *anchored* to the product of two earlier tiles.
 * For one designated "answer slot" the tile equals that product exactly. For
 * every other slot the tile is a ±20% jitter of a chosen seed pair-product —
 * close enough to look "multiplication-shaped" but never equal to any actual
 * earlier-pair product (which would create a second triple).
 *
 * Why this design:
 *   - All tiles are anchored to multiplications of earlier tiles, so the
 *     answer doesn't pop out as the only "product-shaped" number on the board.
 *   - Within-board variance is naturally bounded: each new tile sits within
 *     a controlled growth ratio of the previous one (≤ MAX_GROWTH_RATIO).
 *   - Near-misses are dense everywhere, not just around the answer.
 *
 * A "strategy" here is a (answer_slot, answer_pair) tuple. The answer pair
 * specifies which two earlier slot indices multiply to form the answer.
 */

export type GameMode = "practice" | "regular" | "expert";

/**
 * Maximum tile value per mode.
 * - practice: every tile ≤ 12 (single hex, multiplication-table drill).
 * - regular & expert: tiles up to 132 across the recursive hex-of-hexes.
 *
 * Regular mode adds an extra constraint *on the meta target*: N must be one
 * of {48, 60, 72, 80, 96, 120} with answer pair from {6, 8, 10, 12}. That
 * shaping happens in `generateRegularBundle`; the per-tile cap is the same
 * 132 expert mode uses.
 */
export const MAX_TILE_BY_MODE: Record<GameMode, number> = {
  practice: 12,
  regular: 132,
  expert: 132,
};

/** Default upper bound — equal to expert mode for backwards-compatible callers. */
const MAX_TILE = MAX_TILE_BY_MODE.expert;
const SMALL_MAX = 12;
const JITTER = 0.20;
const MAX_GROWTH_RATIO = 2.5;

function rand(n: number): number {
  return Math.floor(Math.random() * n);
}

function randInt(lo: number, hi: number): number {
  return lo + rand(hi - lo + 1);
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[rand(arr.length)]!;
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export interface Strategy {
  readonly name: string;
  readonly answerSlot: 2 | 3 | 4 | 5; // C=2, D=3, E=4, F=5
  readonly answerPair: readonly [number, number]; // both indices < answerSlot
  readonly weight: number;
}

export interface Board {
  target: number;
  numbers: number[];
  correctA: number;
  correctB: number;
  strategy: string;
}

// ============================================================================
// Universal predicates ("obviousness checks")
//
// Every board returned by generateBoard() must satisfy all of these. They are
// exported so the test suite can run them against samples from each strategy.
// ============================================================================

/** Count valid (a, b, a*b) triples where all three are distinct tiles. */
export function countTriples(arr: readonly number[]): number {
  let triples = 0;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i]!;
      const b = arr[j]!;
      const prod = a * b;
      const idx = arr.indexOf(prod);
      if (idx !== -1 && idx !== i && idx !== j) triples++;
    }
  }
  return triples;
}

/** Count tiles in the small range [1, SMALL_MAX]. */
export function countSmall(arr: readonly number[]): number {
  return arr.filter((n) => n >= 1 && n <= SMALL_MAX).length;
}

/** All 6 tiles distinct integers in [2, maxTile]. */
export function isDistinctInRange(
  arr: readonly number[],
  maxTile: number = MAX_TILE,
): boolean {
  if (arr.length !== 6) return false;
  if (new Set(arr).size !== 6) return false;
  return arr.every((n) => Number.isInteger(n) && n >= 2 && n <= maxTile);
}

/**
 * Count "near-miss" pairs: non-answer pairs (x, y) whose product is within
 * 20% of some other tile z (z != x, z != y, z != x*y). These force the
 * player to actually compute candidate pairings rather than spot-the-pattern.
 */
export function countNearMisses(arr: readonly number[], target: number): number {
  let count = 0;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i]!;
      const b = arr[j]!;
      const prod = a * b;
      if (prod === target) continue;
      for (const z of arr) {
        if (z === a || z === b || z === prod) continue;
        if (Math.abs(prod - z) / z <= 0.2) {
          count++;
          break;
        }
      }
    }
  }
  return count;
}

/**
 * Largest ratio between consecutive sorted tiles. Bounded growth means no
 * "tile A is tiny, tile B is huge" gap that lets the player rule out big
 * tiles as candidate factors.
 */
export function maxGrowthRatio(arr: readonly number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  let max = 1;
  for (let i = 1; i < sorted.length; i++) {
    max = Math.max(max, sorted[i]! / sorted[i - 1]!);
  }
  return max;
}

export interface PredicateResult {
  distinctInRange: boolean;
  exactlyOneTriple: boolean;
  enoughSmalls: boolean;
  enoughNearMisses: boolean;
  growthBounded: boolean;
}

export function checkPredicates(
  numbers: readonly number[],
  target: number,
  maxTile: number = MAX_TILE,
): PredicateResult {
  return {
    distinctInRange: isDistinctInRange(numbers, maxTile),
    exactlyOneTriple: countTriples(numbers) === 1,
    enoughSmalls: countSmall(numbers) >= 2,
    enoughNearMisses: countNearMisses(numbers, target) >= 2,
    growthBounded: maxGrowthRatio(numbers) <= MAX_GROWTH_RATIO,
  };
}

export function passesAllPredicates(
  numbers: readonly number[],
  target: number,
  maxTile: number = MAX_TILE,
): boolean {
  const r = checkPredicates(numbers, target, maxTile);
  return (
    r.distinctInRange &&
    r.exactlyOneTriple &&
    r.enoughSmalls &&
    r.enoughNearMisses &&
    r.growthBounded
  );
}

/**
 * Test-facing invariant: every non-answer tile is within ±JITTER of some
 * earlier-pair product (the answer tile equals such a product exactly).
 * This is the design promise of the product-derived generator.
 */
export function everyTileNearEarlierProduct(
  numbersInSlotOrder: readonly number[],
): boolean {
  // Slots 0 and 1 (A, B) are seeded freely; only slots 2..5 must satisfy.
  for (let k = 2; k < numbersInSlotOrder.length; k++) {
    const tile = numbersInSlotOrder[k]!;
    let ok = false;
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const p = numbersInSlotOrder[i]! * numbersInSlotOrder[j]!;
        if (p === 0) continue;
        if (Math.abs(tile - p) / p <= JITTER + 1e-9) {
          ok = true;
          break;
        }
      }
      if (ok) break;
    }
    if (!ok) return false;
  }
  return true;
}

// ============================================================================
// Strategy enumeration
// ============================================================================

const SLOT_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

function pairsBelow(k: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      out.push([i, j]);
    }
  }
  return out;
}

/**
 * Enumerate feasible (answerSlot, answerPair) sub-strategies and assign
 * weights so each answer slot keeps its target share (C=10%, D/E/F=30%).
 *
 * Feasibility filter: at the answer slot k the tile equals t[i]*t[j]; the
 * growth-ratio cap requires t[i]*t[j] / t[k-1] ≤ MAX_GROWTH_RATIO. When
 * j = k-1 (the answer pair includes the immediately previous slot) this
 * collapses to t[i] ≤ MAX_GROWTH_RATIO, so:
 *   - i = 0 is feasible only if A is constrained to 2 (handled in pickAB).
 *   - i ≥ 1 is impossible (B ≥ 3 always exceeds the cap), so we drop it.
 *
 * Additionally drop F=A×B: by slot E the chain has always grown past A*B
 * (C is jittered from A*B and excludes the value A*B itself, so C ≠ A*B,
 * and D > C; the picker rarely produces D < A*B), so F = A*B < E violates
 * ascending order. Empirically 0/1000 attempts succeed.
 */
const PRACTICALLY_INFEASIBLE = new Set<string>(["answer-F=A×B"]);

function buildStrategies(): Strategy[] {
  const slotWeights: Record<number, number> = { 2: 0.10, 3: 0.30, 4: 0.30, 5: 0.30 };
  const out: Strategy[] = [];
  for (const slot of [2, 3, 4, 5] as const) {
    const feasible = pairsBelow(slot).filter(([i, j]) => {
      // Drop pairs (i, slot-1) with i ≥ 1: growth ratio = t[i] ≥ 3 > 2.5.
      if (j === slot - 1 && i >= 1) return false;
      const name = `answer-${SLOT_LETTERS[slot]}=${SLOT_LETTERS[i]}×${SLOT_LETTERS[j]}`;
      if (PRACTICALLY_INFEASIBLE.has(name)) return false;
      return true;
    });
    const w = slotWeights[slot]! / feasible.length;
    for (const [i, j] of feasible) {
      out.push({
        name: `answer-${SLOT_LETTERS[slot]}=${SLOT_LETTERS[i]}×${SLOT_LETTERS[j]}`,
        answerSlot: slot,
        answerPair: [i, j],
        weight: w,
      });
    }
  }
  return out;
}

/**
 * True when the strategy's answer pair forces the growth ratio at the answer
 * slot to equal A — i.e. answerPair = (0, answerSlot-1). For these we must
 * constrain A=2 to satisfy MAX_GROWTH_RATIO.
 */
function requiresASmall(strat: Strategy): boolean {
  return (
    strat.answerSlot === 2 ||
    (strat.answerPair[0] === 0 && strat.answerPair[1] === strat.answerSlot - 1)
  );
}

export const STRATEGIES: readonly Strategy[] = buildStrategies();

// ============================================================================
// Core generation
// ============================================================================

/**
 * A candidate board with tiles in slot order (A, B, C, D, E, F), strictly
 * ascending. Exported for tests that need to validate slot-order-dependent
 * invariants (e.g. "tile at slot k is within ±JITTER of a pair-product of
 * tiles at slots < k").
 */
export interface SlotOrderedCandidate {
  numbers: number[];
  target: number;
  a: number;
  b: number;
}

type Candidate = SlotOrderedCandidate;

function earlierProductSet(tiles: readonly number[]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      out.add(tiles[i]! * tiles[j]!);
    }
  }
  return out;
}

/**
 * Pick A and B from small ranges, with B/A ≤ MAX_GROWTH_RATIO and B-A ≤ 6.
 * For answer-C strategies we constrain A=2 so that C/B = A ≤ 2.5 (since
 * C = A*B is the next tile and the growth-ratio cap applies).
 */
function pickAB(strat: Strategy, maxTile: number): [number, number] | null {
  const aMax = requiresASmall(strat) ? 2 : 7;
  const A = randInt(2, aMax);
  const Bmin = A + 1;
  const Bmax = Math.min(A + 6, Math.floor(A * MAX_GROWTH_RATIO), 12, maxTile);
  if (Bmin > Bmax) return null;
  const B = randInt(Bmin, Bmax);
  return [A, B];
}

/**
 * For a non-answer slot: pick a seed pair-product among earlier tiles, then
 * choose a tile within ±JITTER of that seed satisfying all constraints.
 */
function pickJitteredTile(
  tiles: readonly number[],
  prev: number,
  maxTile: number,
): number | null {
  const earlier = earlierProductSet(tiles);
  // Enumerate seed candidates: products of earlier-tile pairs whose jitter
  // window could plausibly contain a valid tile (above prev, within maxTile).
  const seeds: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      const p = tiles[i]! * tiles[j]!;
      // Upper jitter bound is p*(1+JITTER); we need that > prev.
      if (p * (1 + JITTER) <= prev) continue;
      // Lower jitter bound is p*(1-JITTER); we need that ≤ maxTile.
      if (p * (1 - JITTER) > maxTile) continue;
      seeds.push(p);
    }
  }
  if (seeds.length === 0) return null;

  // Try seeds in random order; first one with a non-empty pool wins.
  const uniqueSeeds = [...new Set(seeds)];
  shuffleInPlace(uniqueSeeds);
  for (const seed of uniqueSeeds) {
    const lo = Math.max(prev + 1, Math.ceil(seed * (1 - JITTER)));
    const hi = Math.min(
      maxTile,
      Math.floor(seed * (1 + JITTER)),
      Math.floor(prev * MAX_GROWTH_RATIO),
    );
    if (lo > hi) continue;
    const pool: number[] = [];
    for (let v = lo; v <= hi; v++) {
      if (tiles.includes(v)) continue;
      if (earlier.has(v)) continue;
      pool.push(v);
    }
    if (pool.length > 0) return pickRandom(pool);
  }
  return null;
}

function tryGenerate(strat: Strategy, maxTile: number): Candidate | null {
  const ab = pickAB(strat, maxTile);
  if (!ab) return null;
  const [A, B] = ab;
  const tiles: number[] = [A, B];
  let target = 0;
  let opA = 0;
  let opB = 0;

  for (let slot = 2; slot < 6; slot++) {
    const prev = tiles[slot - 1]!;

    if (slot === strat.answerSlot) {
      const [i, j] = strat.answerPair;
      const tile = tiles[i]! * tiles[j]!;
      if (tile <= prev) return null;
      if (tile > maxTile) return null;
      if (tiles.includes(tile)) return null;
      // Growth-ratio cap relative to prev (predicate enforces this on the
      // final board, but rejecting here saves later predicate failures).
      if (tile / prev > MAX_GROWTH_RATIO) return null;
      tiles.push(tile);
      target = tile;
      opA = tiles[i]!;
      opB = tiles[j]!;
    } else {
      const tile = pickJitteredTile(tiles, prev, maxTile);
      if (tile === null) return null;
      tiles.push(tile);
    }
  }

  return { numbers: tiles, target, a: opA, b: opB };
}

/**
 * Generate a slot-ordered candidate (tiles ascending, no shuffle). Retries
 * until either a valid candidate appears or the attempt budget is exhausted.
 * Exposed for tests that need to validate slot-order invariants.
 */
export function generateCandidateWithStrategy(
  strat: Strategy,
  attempts = 400,
  maxTile: number = MAX_TILE,
): SlotOrderedCandidate | null {
  for (let i = 0; i < attempts; i++) {
    const cand = tryGenerate(strat, maxTile);
    if (!cand) continue;
    if (!passesAllPredicates(cand.numbers, cand.target, maxTile)) continue;
    return cand;
  }
  return null;
}

/**
 * Try to produce a board using a single strategy. Returns the shuffled board
 * suitable for serving to the client.
 */
export function generateBoardWithStrategy(
  strat: Strategy,
  attempts = 400,
  maxTile: number = MAX_TILE,
): Board | null {
  const cand = generateCandidateWithStrategy(strat, attempts, maxTile);
  if (!cand) return null;
  return {
    target: cand.target,
    numbers: shuffleInPlace([...cand.numbers]),
    correctA: cand.a,
    correctB: cand.b,
    strategy: strat.name,
  };
}

function pickWeightedStrategy(): Strategy {
  const total = STRATEGIES.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * total;
  for (const s of STRATEGIES) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return STRATEGIES[STRATEGIES.length - 1]!;
}

/**
 * Top-level board generator. Picks a strategy by weighted random choice,
 * retries within that strategy, and falls back to other strategies if the
 * chosen one can't produce a passing board. Fallback order prefers the
 * same answer slot first so slot-level weights are preserved even when
 * some sub-strategies are infeasible.
 */
export function generateBoard(maxTile: number = MAX_TILE): Board {
  const primary = pickWeightedStrategy();
  const sameSlot = STRATEGIES.filter(
    (s) => s.answerSlot === primary.answerSlot && s.name !== primary.name,
  );
  shuffleInPlace(sameSlot);
  const otherSlots = STRATEGIES.filter((s) => s.answerSlot !== primary.answerSlot);
  shuffleInPlace(otherSlots);
  const order: Strategy[] = [primary, ...sameSlot, ...otherSlots];
  for (const s of order) {
    const board = generateBoardWithStrategy(s, 400, maxTile);
    if (board) return board;
  }
  // Deterministic fallbacks (should be unreachable). Picked per-mode so that
  // fallback boards still respect the mode's upper bound.
  if (maxTile <= 12) {
    return {
      target: 12,
      numbers: shuffleInPlace([2, 3, 4, 7, 11, 12]),
      correctA: 3,
      correctB: 4,
      strategy: "fallback",
    };
  }
  return {
    target: 24,
    numbers: shuffleInPlace([2, 5, 12, 24, 44, 68]),
    correctA: 2,
    correctB: 12,
    strategy: "fallback",
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

// ============================================================================
// Mini-board generation (working backwards from a fixed target)
//
// For the recursive hex-of-hexes mode, every tile T on the meta board needs
// its own 6-tile mini-board whose unique (a, b, a*b) triple multiplies to
// exactly T. We brute-force-pick three filler tiles around the (a, b, T)
// anchor triple and accept the first arrangement that passes all the
// existing universal predicates.
// ============================================================================

/**
 * Enumerate factor pairs (a, b) with 2 ≤ a < b, a * b = T, and b ≤ MAX_TILE.
 * Returns pairs in ascending-a order. Excludes a = b (would collide on tile)
 * and a = 1 (trivial / not allowed since tiles ≥ 2).
 */
export function findFactorPairs(
  T: number,
  maxTile: number = MAX_TILE,
): [number, number][] {
  const out: [number, number][] = [];
  for (let a = 2; a * a < T; a++) {
    if (T % a !== 0) continue;
    const b = T / a;
    if (b <= maxTile) out.push([a, b]);
  }
  return out;
}

/** Quick feasibility check: T has ≥ 1 distinct-factor pair within range. */
export function hasFactorPair(T: number, maxTile: number = MAX_TILE): boolean {
  for (let a = 2; a * a < T; a++) {
    if (T % a === 0 && T / a <= maxTile && T / a > a) return true;
  }
  return false;
}

function tryFillMiniWithPair(
  a: number,
  b: number,
  T: number,
  fillAttempts: number,
  maxTile: number,
): SlotOrderedCandidate | null {
  // Anchors are sorted: [a, b, T] (since a < b and a*b = T ≥ 2b > b).
  // Three fillers go into regions:
  //   R0: [2, a-1] — below a
  //   R1: [a+1, b-1] — between a and b
  //   R2: [b+1, T-1] — between b and T (usually the biggest gap)
  //   R3: [T+1, MAX_TILE] — above T

  // Minimum stones needed in a gap to keep growth ratio ≤ MAX_GROWTH_RATIO.
  const stonesNeeded = (lo: number, hi: number): number => {
    if (hi <= lo) return 0;
    const ratio = hi / lo;
    if (ratio <= MAX_GROWTH_RATIO) return 0;
    return Math.ceil(Math.log(ratio) / Math.log(MAX_GROWTH_RATIO)) - 1;
  };

  const r1Need = stonesNeeded(a, b);
  const r2Need = stonesNeeded(b, T);
  const minStones = r1Need + r2Need;
  if (minStones > 3) return null;

  // Enumerate (n0, n1, n2, n3) with n0+n1+n2+n3 = 3, n1≥r1Need, n2≥r2Need.
  const compositions: [number, number, number, number][] = [];
  for (let n0 = 0; n0 <= 3 - minStones; n0++) {
    for (let n1 = r1Need; n1 <= 3 - n0 - r2Need; n1++) {
      for (let n2 = r2Need; n2 <= 3 - n0 - n1; n2++) {
        const n3 = 3 - n0 - n1 - n2;
        if (n3 < 0) continue;
        compositions.push([n0, n1, n2, n3]);
      }
    }
  }
  if (compositions.length === 0) return null;

  const regions: [number, number][] = [
    [2, a - 1],
    [a + 1, b - 1],
    [b + 1, T - 1],
    [T + 1, maxTile],
  ];

  // Drop compositions that don't fit in their region.
  const feasible = compositions.filter((c) =>
    c.every((n, i) => {
      const [lo, hi] = regions[i]!;
      return hi - lo + 1 >= n;
    }),
  );
  if (feasible.length === 0) return null;

  for (let attempt = 0; attempt < fillAttempts; attempt++) {
    const comp = pickRandom(feasible);
    const fillers: number[] = [];
    let degenerate = false;
    for (let r = 0; r < 4; r++) {
      const n = comp[r]!;
      if (n === 0) continue;
      const [lo, hi] = regions[r]!;
      const arr: number[] = [];
      for (let v = lo; v <= hi; v++) arr.push(v);
      if (arr.length < n) {
        degenerate = true;
        break;
      }
      shuffleInPlace(arr);
      fillers.push(...arr.slice(0, n));
    }
    if (degenerate) continue;
    const tiles = [...fillers, a, b, T].sort((x, y) => x - y);
    if (passesAllPredicates(tiles, T, maxTile)) {
      return { numbers: tiles, target: T, a, b };
    }
  }
  return null;
}

/**
 * Generate a mini-board whose unique factor-pair triple multiplies to `target`.
 * Returns the shuffled board ready to serve, or null if no valid arrangement
 * could be found within the attempt budget.
 *
 * Approach: enumerate factor pairs (a, b) with 2 ≤ a < b, a*b = target.
 * For each pair, brute-force pick three filler tiles from [2, MAX_TILE]
 * (excluding the anchors) and accept the first ascending arrangement that
 * passes all the universal predicates. Yields are tight for "extreme" targets
 * (very small or very large) but the existing predicate set handles the
 * filtering — we don't need any new constraint.
 */
export function generateMiniBoardWithTarget(
  target: number,
  fillAttemptsPerPair = 250,
  maxTile: number = MAX_TILE,
): Board | null {
  const factorPairs = findFactorPairs(target, maxTile);
  if (factorPairs.length === 0) return null;

  const pairs = [...factorPairs];
  shuffleInPlace(pairs);
  for (const [a, b] of pairs) {
    const cand = tryFillMiniWithPair(a, b, target, fillAttemptsPerPair, maxTile);
    if (cand) {
      return {
        target,
        numbers: shuffleInPlace([...cand.numbers]),
        correctA: a,
        correctB: b,
        strategy: `mini-${target}`,
      };
    }
  }
  return null;
}

export interface BoardBundle {
  meta: Board;
  /**
   * Six mini-boards, one per meta tile. `subs[i].target === meta.numbers[i]`.
   * Order matches `meta.numbers` (the shuffled, served-to-client order).
   * Every meta tile is guaranteed to have a valid factor pair so all six
   * sub-boards exist.
   */
  subs: Board[];
}

/**
 * Repair a freshly generated meta board so every one of its 6 tiles has a
 * valid factor pair (and therefore a solvable mini-board). Anchors
 * (correctA, correctB, target) must already qualify — if any anchor is a
 * prime / prime-square the meta is rejected (return null). Filler tiles
 * that lack a factor pair are swapped out for the nearest unused composite
 * tile that does, then the full board is re-validated against all
 * predicates.
 */
function tryRepairMetaForBundle(meta: Board, maxTile: number): Board | null {
  if (
    !hasFactorPair(meta.correctA, maxTile) ||
    !hasFactorPair(meta.correctB, maxTile) ||
    !hasFactorPair(meta.target, maxTile)
  ) {
    return null;
  }
  const anchors = new Set<number>([meta.correctA, meta.correctB, meta.target]);
  const used = new Set<number>(meta.numbers);
  const repaired: number[] = [];
  for (const t of meta.numbers) {
    if (anchors.has(t) || hasFactorPair(t, maxTile)) {
      repaired.push(t);
      continue;
    }
    let chosen = -1;
    for (let d = 1; d < maxTile && chosen < 0; d++) {
      for (const cand of [t - d, t + d]) {
        if (cand < 6 || cand > maxTile) continue;
        if (used.has(cand)) continue;
        if (!hasFactorPair(cand, maxTile)) continue;
        chosen = cand;
        break;
      }
    }
    if (chosen < 0) return null;
    used.delete(t);
    used.add(chosen);
    repaired.push(chosen);
  }
  if (!passesAllPredicates(repaired, meta.target, maxTile)) return null;
  return { ...meta, numbers: repaired };
}

/**
 * Generate a meta board plus a mini-board for every one of its 6 tiles.
 * Guarantees all six sub-boards are present. Rejects/repairs meta boards
 * whose tiles can't all be turned into mini-boards.
 */
export function generateBoardBundle(
  // Per-attempt success is ~0.2% because tryRepairMetaForBundle's swap
  // tends to break the strategy's quality predicates (countTriples,
  // enoughNearMisses). 10k attempts pushes per-call success > 99.99%
  // and still completes in well under 100ms on a modern machine.
  maxOuterAttempts = 10000,
  maxTile: number = MAX_TILE,
): BoardBundle {
  for (let attempt = 0; attempt < maxOuterAttempts; attempt++) {
    const raw = generateBoard(maxTile);
    const meta = tryRepairMetaForBundle(raw, maxTile);
    if (!meta) continue;
    const subs: Board[] = [];
    let ok = true;
    for (const t of meta.numbers) {
      const sub = generateMiniBoardWithTarget(t, 250, maxTile);
      if (!sub) {
        ok = false;
        break;
      }
      subs.push(sub);
    }
    if (ok) return { meta, subs };
  }
  throw new Error("generateBoardBundle: exhausted retries without a valid bundle");
}

// ============================================================================
// Regular-mode generation (constrained recursive bundle)
//
// Regular mode is the "sweet spot" between practice (single hex, ≤12) and
// expert (full recursive, ≤132). Every operand the player mentally
// multiplies stays in {6, 8, 10, 12} — the upper half of the times table —
// while the meta target N is one of six familiar two-step products:
// {48, 60, 72, 80, 96, 120}. Filler tiles still range up to 132 so the
// growth-bounded predicate has room to breathe.
// ============================================================================

/** Allowed meta targets for regular mode (six "round" products). */
export const REGULAR_TARGETS: readonly number[] = [48, 60, 72, 80, 96, 120];

/**
 * For each regular-mode meta target, the single allowed answer pair from
 * {6, 8, 10, 12}. Picked so each pair appears exactly once across the six
 * targets — i.e., kids see every (a, b) combination at the meta level over
 * a few games.
 */
export const REGULAR_PAIRS_BY_N: Readonly<
  Record<number, ReadonlyArray<readonly [number, number]>>
> = {
  48: [[6, 8]],
  60: [[6, 10]],
  72: [[6, 12]],
  80: [[8, 10]],
  96: [[8, 12]],
  120: [[10, 12]],
};

const REGULAR_META_MAX_TILE = 132;
const REGULAR_META_MIN_FILLER = 6;

/**
 * Values reserved for the regular-mode meta anchors — the operand set
 * {6, 8, 10, 12} ∪ the target set {48, 60, 72, 80, 96, 120}. Filler
 * meta tiles must avoid these so the three "throwaway" sub-hexes never
 * duplicate answer values used by the three anchor sub-hexes.
 *
 * Note: with this exclusion, T = 72, 96, 120 cannot satisfy the
 * `enoughNearMisses` meta predicate (max attainable NM = 1 across every
 * legal filler combination — the only small-product pairs within ±20%
 * of those targets are {8,10}/{48,60}, all reserved). Those targets are
 * therefore effectively unreachable until the near-miss predicate is
 * relaxed for Regular meta. They are kept in REGULAR_TARGETS so the
 * design surface doesn't shift; generateRegularBundle's outer retry
 * loop simply re-rolls when one is picked.
 */
const REGULAR_META_RESERVED: ReadonlySet<number> = new Set([
  6, 8, 10, 12, 48, 60, 72, 80, 96, 120,
]);

/**
 * Minimum stones needed in a (lo, hi) gap so the consecutive-ratio cap
 * (MAX_GROWTH_RATIO) can be satisfied. Same logic as in tryFillMiniWithPair.
 */
function stonesNeededForGap(lo: number, hi: number): number {
  if (hi <= lo) return 0;
  const ratio = hi / lo;
  if (ratio <= MAX_GROWTH_RATIO) return 0;
  return Math.ceil(Math.log(ratio) / Math.log(MAX_GROWTH_RATIO)) - 1;
}

/**
 * Try to build the *meta* board for a regular-mode bundle. Anchors are
 * (a, b, T) drawn from REGULAR_PAIRS_BY_N; three fillers come from
 * factor-pair-having values in [6, 132] minus REGULAR_META_RESERVED,
 * distributed across the four regions around the anchors so the
 * growth-bounded predicate holds.
 */
function tryRegularMeta(): SlotOrderedCandidate | null {
  const T = pickRandom(REGULAR_TARGETS);
  const [a, b] = pickRandom(REGULAR_PAIRS_BY_N[T]!);
  const r1Need = stonesNeededForGap(a, b);
  const r2Need = stonesNeededForGap(b, T);
  if (r1Need + r2Need > 3) return null;

  const regions: [number, number][] = [
    [REGULAR_META_MIN_FILLER, a - 1],
    [a + 1, b - 1],
    [b + 1, T - 1],
    [T + 1, REGULAR_META_MAX_TILE],
  ];
  // Each filler must itself have a factor pair in [2, 12] (so its sub-hex
  // has a kid-friendly answer pair) and must NOT be in REGULAR_META_RESERVED
  // (so throwaway sub-hexes never duplicate anchor values).
  const regionPools = regions.map(([lo, hi]) => {
    const out: number[] = [];
    for (let v = Math.max(lo, REGULAR_META_MIN_FILLER); v <= hi; v++) {
      if (REGULAR_META_RESERVED.has(v)) continue;
      if (hasFactorPair(v, 12)) out.push(v);
    }
    return out;
  });

  const compositions: [number, number, number, number][] = [];
  for (let n0 = 0; n0 <= 3; n0++) {
    for (let n1 = r1Need; n1 <= 3 - n0; n1++) {
      for (let n2 = r2Need; n2 <= 3 - n0 - n1; n2++) {
        const n3 = 3 - n0 - n1 - n2;
        if (n3 < 0) continue;
        if (
          regionPools[0]!.length < n0 ||
          regionPools[1]!.length < n1 ||
          regionPools[2]!.length < n2 ||
          regionPools[3]!.length < n3
        ) {
          continue;
        }
        compositions.push([n0, n1, n2, n3]);
      }
    }
  }
  if (compositions.length === 0) return null;

  // Per the plan, when the constrained pool causes meta retries to climb
  // we bump the inner attempt budget rather than relax the disjointness
  // constraint. 300 attempts is well above empirical needs for the
  // strict-feasible Ts (48, 60, 80).
  for (let attempt = 0; attempt < 300; attempt++) {
    const comp = pickRandom(compositions);
    const fillers: number[] = [];
    for (let r = 0; r < 4; r++) {
      const n = comp[r]!;
      if (n === 0) continue;
      const pool = [...regionPools[r]!];
      shuffleInPlace(pool);
      fillers.push(...pool.slice(0, n));
    }
    const tiles = [a, b, T, ...fillers].sort((x, y) => x - y);
    if (passesAllPredicates(tiles, T, REGULAR_META_MAX_TILE)) {
      return { numbers: tiles, target: T, a, b };
    }
  }
  return null;
}

/**
 * Build a sub-hex for a regular-mode meta tile T. The answer pair (a, b)
 * is drawn only from factor pairs in [2, 12], so the kid's mental
 * multiplication stays bounded. Filler tiles are allowed up to max(T, 12)
 * so very small T (6, 8) still have room for three distinct fillers.
 *
 * The near-miss predicate is dropped here — boards small enough to anchor
 * on T = 6 or T = 8 simply can't fit two near-misses, and forcing them
 * would either require larger fillers (breaking the kid-friendly leaf
 * promise) or omit small N from the meta-target set entirely.
 */
function tryRegularSubBoard(T: number): Board | null {
  const subMaxTile = Math.max(T, 12);
  const pairs = findFactorPairs(T, 12);
  if (pairs.length === 0) return null;
  const ordered = [...pairs];
  shuffleInPlace(ordered);
  for (const [a, b] of ordered) {
    const r1Need = stonesNeededForGap(a, b);
    const r2Need = stonesNeededForGap(b, T);
    if (r1Need + r2Need > 3) continue;
    const regions: [number, number][] = [
      [2, a - 1],
      [a + 1, b - 1],
      [b + 1, T - 1],
      [T + 1, subMaxTile],
    ];
    const compositions: [number, number, number, number][] = [];
    for (let n0 = 0; n0 <= 3; n0++) {
      for (let n1 = r1Need; n1 <= 3 - n0; n1++) {
        for (let n2 = r2Need; n2 <= 3 - n0 - n1; n2++) {
          const n3 = 3 - n0 - n1 - n2;
          if (n3 < 0) continue;
          if (regions[3]![1] - regions[3]![0] + 1 < n3) continue;
          compositions.push([n0, n1, n2, n3]);
        }
      }
    }
    if (compositions.length === 0) continue;

    for (let attempt = 0; attempt < 300; attempt++) {
      const comp = pickRandom(compositions);
      const fillers: number[] = [];
      let degenerate = false;
      for (let r = 0; r < 4; r++) {
        const n = comp[r]!;
        if (n === 0) continue;
        const [lo, hi] = regions[r]!;
        const arr: number[] = [];
        for (let v = lo; v <= hi; v++) arr.push(v);
        if (arr.length < n) {
          degenerate = true;
          break;
        }
        shuffleInPlace(arr);
        fillers.push(...arr.slice(0, n));
      }
      if (degenerate) continue;
      const tiles = [...fillers, a, b, T].sort((x, y) => x - y);
      if (
        isDistinctInRange(tiles, subMaxTile) &&
        countTriples(tiles) === 1 &&
        maxGrowthRatio(tiles) <= MAX_GROWTH_RATIO
      ) {
        return {
          target: T,
          numbers: shuffleInPlace([...tiles]),
          correctA: a,
          correctB: b,
          strategy: `regular-sub-${T}`,
        };
      }
    }
  }
  return null;
}

/**
 * Build a complete regular-mode bundle: a constrained meta board plus six
 * sub-hexes (one per meta tile, in the meta's shuffled order). Every
 * operand the player picks — at the meta level and at each sub-hex —
 * comes from {2..12}; only displayed tile values exceed 12.
 *
 * Empirically yields ~70%+ on the first attempt; 200 retries push that
 * to effectively 100%.
 */
export function generateRegularBundle(maxAttempts = 200): BoardBundle {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const meta = tryRegularMeta();
    if (!meta) continue;
    const shuffledNumbers = shuffleInPlace([...meta.numbers]);
    const subs: Board[] = [];
    let ok = true;
    for (const t of shuffledNumbers) {
      const sub = tryRegularSubBoard(t);
      if (!sub) {
        ok = false;
        break;
      }
      subs.push(sub);
    }
    if (!ok) continue;
    return {
      meta: {
        target: meta.target,
        numbers: shuffledNumbers,
        correctA: meta.a,
        correctB: meta.b,
        strategy: `regular-${meta.target}`,
      },
      subs,
    };
  }
  throw new Error("generateRegularBundle: exhausted retries without a valid bundle");
}

/**
 * Mode-aware convenience wrapper.
 *
 * - Practice mode: a single board with no sub-boards. The recursive
 *   structure isn't viable in [2, 12] because primes (2, 3, 5, 7, 11) and
 *   prime-powers (4, 9) can't be decomposed into a *distinct* factor pair,
 *   so any meta tile in that set has no valid sub-puzzle. Practice mode
 *   simply skips sub-hexes entirely — the most age-appropriate UX for
 *   3rd-grade times-table drill.
 * - Regular mode: full recursive bundle with a constrained meta target
 *   (REGULAR_TARGETS) and answer pair from {6, 8, 10, 12}.
 * - Expert mode: full recursive bundle with no extra constraints, tiles
 *   up to 132.
 */
export function generateBoardBundleForMode(
  mode: GameMode,
  maxOuterAttempts?: number,
): BoardBundle {
  if (mode === "practice") {
    return { meta: generateBoard(MAX_TILE_BY_MODE.practice), subs: [] };
  }
  if (mode === "regular") {
    return maxOuterAttempts === undefined
      ? generateRegularBundle()
      : generateRegularBundle(maxOuterAttempts);
  }
  // Expert. Pass maxOuterAttempts only when explicitly provided so we
  // don't shadow generateBoardBundle's tuned default.
  return maxOuterAttempts === undefined
    ? generateBoardBundle(undefined, MAX_TILE_BY_MODE[mode])
    : generateBoardBundle(maxOuterAttempts, MAX_TILE_BY_MODE[mode]);
}
