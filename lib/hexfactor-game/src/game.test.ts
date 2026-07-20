import { describe, expect, it } from "vitest";
import {
  MAX_TILE_BY_MODE,
  STRATEGIES,
  type Strategy,
  type SlotOrderedCandidate,
  checkPredicates,
  countNearMisses,
  countSmall,
  countTriples,
  everyTileNearEarlierProduct,
  generateBoard,
  generateBoardBundleForMode,
  generateBoardWithStrategy,
  generateCandidateWithStrategy,
  isDistinctInRange,
  maxGrowthRatio,
  passesAllPredicates,
} from "./index";

const SAMPLES_PER_SLOT = 400;
const DISPATCHER_SAMPLES = 2000;

interface SampledBoard {
  numbers: number[];
  target: number;
  correctA: number;
  correctB: number;
  strategy: string;
}

interface SampledCandidate extends SlotOrderedCandidate {
  strategyName: string;
}

const STRATEGIES_BY_SLOT: Record<number, Strategy[]> = { 2: [], 3: [], 4: [], 5: [] };
for (const s of STRATEGIES) STRATEGIES_BY_SLOT[s.answerSlot]!.push(s);

const SLOT_LETTER: Record<number, string> = { 2: "C", 3: "D", 4: "E", 5: "F" };

function sampleSlot(slot: number, n: number): SampledBoard[] {
  // Round-robin across all sub-strategies for this answer slot. Some
  // sub-strategies may be infeasible (their answer pair-product never fits
  // ≤ MAX_TILE in practice); those simply fail and we skip them. Aggregate
  // sample target is `n` boards across all feasible sub-strategies.
  const out: SampledBoard[] = [];
  const subs = STRATEGIES_BY_SLOT[slot]!;
  let i = 0;
  let consecutiveFailures = 0;
  while (out.length < n && consecutiveFailures < subs.length * 4) {
    const sub = subs[i % subs.length]!;
    const b = generateBoardWithStrategy(sub);
    if (b) {
      out.push(b);
      consecutiveFailures = 0;
    } else {
      consecutiveFailures++;
    }
    i++;
  }
  return out;
}

function sampleSlotCandidates(slot: number, n: number): SampledCandidate[] {
  const out: SampledCandidate[] = [];
  const subs = STRATEGIES_BY_SLOT[slot]!;
  let i = 0;
  let consecutiveFailures = 0;
  while (out.length < n && consecutiveFailures < subs.length * 4) {
    const sub = subs[i % subs.length]!;
    const c = generateCandidateWithStrategy(sub);
    if (c) {
      out.push({ ...c, strategyName: sub.name });
      consecutiveFailures = 0;
    } else {
      consecutiveFailures++;
    }
    i++;
  }
  return out;
}

describe("game.ts: per-answer-slot generation", () => {
  for (const slot of [2, 3, 4, 5] as const) {
    describe(`answer slot ${SLOT_LETTER[slot]}`, () => {
      const boards = sampleSlot(slot, SAMPLES_PER_SLOT);
      const candidates = sampleSlotCandidates(slot, SAMPLES_PER_SLOT);

      it("collects the requested sample size", () => {
        expect(boards.length).toBe(SAMPLES_PER_SLOT);
        expect(candidates.length).toBe(SAMPLES_PER_SLOT);
      });

      it("every board is 6 distinct integers in [2, 132]", () => {
        for (const b of boards) {
          expect(isDistinctInRange(b.numbers)).toBe(true);
        }
      });

      it("every board has exactly one (a, b, a*b) triple", () => {
        for (const b of boards) {
          expect(countTriples(b.numbers)).toBe(1);
        }
      });

      it("every board has at least 2 small tiles (<= 12)", () => {
        for (const b of boards) {
          expect(countSmall(b.numbers)).toBeGreaterThanOrEqual(2);
        }
      });

      it("every board has at least 2 near-miss pairs", () => {
        for (const b of boards) {
          expect(countNearMisses(b.numbers, b.target)).toBeGreaterThanOrEqual(2);
        }
      });

      it("max growth ratio between consecutive sorted tiles ≤ 2.5", () => {
        for (const b of boards) {
          expect(maxGrowthRatio(b.numbers)).toBeLessThanOrEqual(2.5);
        }
      });

      it("the recorded operands actually multiply to the target", () => {
        for (const b of boards) {
          expect(b.correctA * b.correctB).toBe(b.target);
          expect(b.numbers).toContain(b.correctA);
          expect(b.numbers).toContain(b.correctB);
          expect(b.numbers).toContain(b.target);
        }
      });

      it("design invariant: every slot-≥C tile is within ±20% of an earlier-pair product", () => {
        for (const c of candidates) {
          expect(
            everyTileNearEarlierProduct(c.numbers),
            `${c.strategyName} numbers=${JSON.stringify(c.numbers)} target=${c.target}`,
          ).toBe(true);
        }
      });

      it("the answer tile equals the product of the strategy's declared answer pair", () => {
        for (const c of candidates) {
          const sub = STRATEGIES.find((s) => s.name === c.strategyName)!;
          const [i, j] = sub.answerPair;
          expect(c.numbers[i]! * c.numbers[j]!).toBe(c.target);
          // The answer tile is at slot answerSlot, in slot order.
          expect(c.numbers[sub.answerSlot]).toBe(c.target);
          // correctA / correctB match the pair (in some order).
          const operands = [c.a, c.b].sort((x, y) => x - y);
          const expectedOperands = [c.numbers[i]!, c.numbers[j]!].sort((x, y) => x - y);
          expect(operands).toEqual(expectedOperands);
        }
      });

      it("passes the consolidated passesAllPredicates check", () => {
        for (const b of boards) {
          expect(passesAllPredicates(b.numbers, b.target)).toBe(true);
        }
      });
    });
  }
});

describe("game.ts: indistinguishability across answer slots", () => {
  // Player observes the *sorted set of 6 tiles*. They can't directly tell
  // which tile is the answer, so the genuine identifiability concern is
  // whether the sorted-tile shape differs across answer slots in a way that
  // narrows the search. With product-derived generation sharing the same
  // A/B seeding distribution and growth ratio, sorted-position bands should
  // overlap heavily across all four slot strategies.
  const samples: Record<number, SampledBoard[]> = { 2: [], 3: [], 4: [], 5: [] };
  for (const slot of [2, 3, 4, 5] as const) {
    samples[slot] = sampleSlot(slot, SAMPLES_PER_SLOT);
  }

  function statsFor(boards: SampledBoard[]) {
    const smalls: number[] = [];
    const nearMisses: number[] = [];
    const sortedPos: number[][] = [[], [], [], [], [], []];
    for (const b of boards) {
      smalls.push(countSmall(b.numbers));
      nearMisses.push(countNearMisses(b.numbers, b.target));
      const sorted = [...b.numbers].sort((x, y) => x - y);
      for (let i = 0; i < 6; i++) sortedPos[i]!.push(sorted[i]!);
    }
    return { smalls, nearMisses, sortedPos };
  }

  function rangesOverlap(a: [number, number], b: [number, number]): boolean {
    return a[0] <= b[1] && b[0] <= a[1];
  }

  function quantileBand(xs: number[]): [number, number] {
    const sorted = [...xs].sort((a, b) => a - b);
    const lo = sorted[Math.floor((sorted.length - 1) * 0.1)]!;
    const hi = sorted[Math.floor((sorted.length - 1) * 0.9)]!;
    return [lo, hi];
  }

  const allStats: Record<string, ReturnType<typeof statsFor>> = {};
  for (const slot of [2, 3, 4, 5] as const) {
    allStats[SLOT_LETTER[slot]!] = statsFor(samples[slot]!);
  }

  for (const key of ["smalls", "nearMisses"] as const) {
    it(`stat "${key}" 10–90% bands overlap across all slot pairs`, () => {
      const bands: Record<string, [number, number]> = {};
      for (const name of Object.keys(allStats)) {
        bands[name] = quantileBand(allStats[name]![key]);
      }
      const names = Object.keys(bands);
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          const a = bands[names[i]!]!;
          const b = bands[names[j]!]!;
          expect(
            rangesOverlap(a, b),
            `${names[i]} ${JSON.stringify(a)} vs ${names[j]} ${JSON.stringify(b)}`,
          ).toBe(true);
        }
      }
    });
  }

  for (let pos = 0; pos < 6; pos++) {
    it(`sorted position ${pos} (10th–90th percentile) overlaps across slots`, () => {
      const bands: Record<string, [number, number]> = {};
      for (const name of Object.keys(allStats)) {
        bands[name] = quantileBand(allStats[name]!.sortedPos[pos]!);
      }
      const names = Object.keys(bands);
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          const a = bands[names[i]!]!;
          const b = bands[names[j]!]!;
          expect(
            rangesOverlap(a, b),
            `pos ${pos}: ${names[i]} ${JSON.stringify(a)} vs ${names[j]} ${JSON.stringify(b)}`,
          ).toBe(true);
        }
      }
    });
  }
});

describe("game.ts: per-sub-strategy feasibility", () => {
  // Every sub-strategy registered in STRATEGIES must be reachable: it should
  // produce at least one passing board within a generous attempt budget.
  // This guards against silently shipping dead strategies that the dispatcher
  // would always have to fall away from.
  for (const s of STRATEGIES) {
    it(`${s.name} produces a valid board within 800 attempts`, () => {
      const b = generateBoardWithStrategy(s, 800);
      expect(b, `${s.name} failed to produce any board`).not.toBeNull();
      expect(b!.strategy).toBe(s.name);
      expect(passesAllPredicates(b!.numbers, b!.target)).toBe(true);
    });
  }
});

describe("game.ts: dispatcher", () => {
  it("generateBoard always returns a board passing all predicates", () => {
    for (let i = 0; i < 500; i++) {
      const b = generateBoard();
      const r = checkPredicates(b.numbers, b.target);
      expect(r).toEqual({
        distinctInRange: true,
        exactlyOneTriple: true,
        enoughSmalls: true,
        enoughNearMisses: true,
        growthBounded: true,
      });
      expect(b.correctA * b.correctB).toBe(b.target);
    }
  });

  it("answer-slot frequency roughly matches the configured 10/30/30/30 split", () => {
    const slotCounts: Record<string, number> = { C: 0, D: 0, E: 0, F: 0 };
    let fallback = 0;
    for (let i = 0; i < DISPATCHER_SAMPLES; i++) {
      const b = generateBoard();
      if (b.strategy === "fallback") {
        fallback++;
        continue;
      }
      // Strategy name is "answer-X=...", first letter after the dash is the slot.
      const m = b.strategy.match(/^answer-([CDEF])/);
      if (m) slotCounts[m[1]!]!++;
    }
    expect(fallback).toBe(0);
    const expected: Record<string, number> = {
      C: 0.10 * DISPATCHER_SAMPLES,
      D: 0.30 * DISPATCHER_SAMPLES,
      E: 0.30 * DISPATCHER_SAMPLES,
      F: 0.30 * DISPATCHER_SAMPLES,
    };
    for (const slot of ["C", "D", "E", "F"]) {
      const actual = slotCounts[slot]!;
      const exp = expected[slot]!;
      // Allow generous slack: ±50% relative for C (small N), ±30% for D/E/F.
      const slack = slot === "C" ? 0.5 : 0.3;
      expect(actual, `${slot}: got ${actual}, expected ~${exp}`).toBeGreaterThan(exp * (1 - slack));
      expect(actual, `${slot}: got ${actual}, expected ~${exp}`).toBeLessThan(exp * (1 + slack));
    }
  });
});

import {
  findFactorPairs,
  hasFactorPair,
  generateMiniBoardWithTarget,
  generateBoardBundle,
} from "./index";

describe("game.ts: findFactorPairs / hasFactorPair", () => {
  it("returns no pairs for primes", () => {
    for (const p of [2, 3, 5, 7, 11, 13, 17, 23, 29, 31, 41, 53, 67, 89, 97, 113, 131]) {
      expect(findFactorPairs(p)).toEqual([]);
      expect(hasFactorPair(p)).toBe(false);
    }
  });

  it("returns no pairs for prime squares (a == b not allowed)", () => {
    for (const sq of [4, 9, 25, 49, 121]) {
      expect(findFactorPairs(sq)).toEqual([]);
      expect(hasFactorPair(sq)).toBe(false);
    }
  });

  it("enumerates correct factor pairs for composites", () => {
    expect(findFactorPairs(12)).toEqual([
      [2, 6],
      [3, 4],
    ]);
    expect(findFactorPairs(24)).toEqual([
      [2, 12],
      [3, 8],
      [4, 6],
    ]);
    expect(findFactorPairs(132)).toEqual([
      [2, 66],
      [3, 44],
      [4, 33],
      [6, 22],
      [11, 12],
    ]);
  });

  it("excludes pairs where b > MAX_TILE (132)", () => {
    expect(findFactorPairs(266)).toEqual([
      [7, 38],
      [14, 19],
    ]);
  });
});

describe("game.ts: generateMiniBoardWithTarget", () => {
  it("returns null for primes and prime squares", () => {
    expect(generateMiniBoardWithTarget(7)).toBeNull();
    expect(generateMiniBoardWithTarget(49)).toBeNull();
    expect(generateMiniBoardWithTarget(121)).toBeNull();
  });

  it("produces a valid 6-tile board for common composites", () => {
    const targets = [6, 8, 10, 12, 15, 18, 20, 24, 28, 36, 40, 48, 60, 72, 96, 120];
    for (const t of targets) {
      const board = generateMiniBoardWithTarget(t);
      expect(board, `target=${t}`).not.toBeNull();
      if (!board) continue;
      expect(board.numbers).toHaveLength(6);
      expect(new Set(board.numbers).size).toBe(6);
      expect(board.numbers).toContain(t);
      expect(board.numbers).toContain(board.correctA);
      expect(board.numbers).toContain(board.correctB);
      expect(board.correctA * board.correctB).toBe(t);
      expect(board.target).toBe(t);
      const sorted = [...board.numbers].sort((x, y) => x - y);
      expect(passesAllPredicates(sorted, t)).toBe(true);
    }
  });

  it("produces valid mini-boards for tight large targets", () => {
    for (const t of [126, 128, 130, 132]) {
      const board = generateMiniBoardWithTarget(t);
      expect(board, `target=${t}`).not.toBeNull();
    }
  });
});

// ============================================================================
// Practice-mode coverage (maxTile = 12). The existing assertions above run
// against the default maxTile = 132 (expert). Here we re-validate the
// algorithm's invariants when constrained to the multiplication-table range.
// Yield is naturally lower in this tight space, so we use smaller sample
// targets and a generous attempt budget per strategy.
// ============================================================================
describe("game.ts: practice mode (maxTile=12)", () => {
  const MAX = MAX_TILE_BY_MODE.practice;
  const REG_SAMPLES = 60;

  it("at least one strategy produces a valid board within budget", () => {
    let any = false;
    for (const s of STRATEGIES) {
      const b = generateBoardWithStrategy(s, 800, MAX);
      if (b) {
        any = true;
        expect(passesAllPredicates(b.numbers, b.target, MAX)).toBe(true);
        expect(b.numbers.every((n) => n >= 2 && n <= MAX)).toBe(true);
      }
    }
    expect(any).toBe(true);
  });

  it("generateBoard always returns a board passing predicates with all tiles ≤ 12", () => {
    for (let i = 0; i < REG_SAMPLES; i++) {
      const b = generateBoard(MAX);
      const r = checkPredicates(b.numbers, b.target, MAX);
      expect(r).toEqual({
        distinctInRange: true,
        exactlyOneTriple: true,
        enoughSmalls: true,
        enoughNearMisses: true,
        growthBounded: true,
      });
      expect(b.correctA * b.correctB).toBe(b.target);
      expect(b.numbers.every((n) => n >= 2 && n <= MAX)).toBe(true);
    }
  });

  it("generateBoardBundleForMode('practice') produces a single meta board with no sub-puzzles", () => {
    // Practice mode skips the recursive sub-board structure: see the doc on
    // generateBoardBundleForMode in game.ts for why ([2, 12] contains
    // primes/prime-powers that can't be decomposed into a distinct factor
    // pair). The bundle is the meta board alone.
    for (let i = 0; i < 12; i++) {
      const bundle = generateBoardBundleForMode("practice");
      expect(bundle.subs).toHaveLength(0);
      expect(bundle.meta.numbers).toHaveLength(6);
      expect(bundle.meta.numbers.every((n) => n >= 2 && n <= MAX)).toBe(true);
      expect(bundle.meta.numbers).toContain(bundle.meta.target);
      expect(bundle.meta.correctA * bundle.meta.correctB).toBe(bundle.meta.target);
      expect(passesAllPredicates(bundle.meta.numbers, bundle.meta.target, MAX)).toBe(true);
    }
  });

  it("candidate slot-order invariant holds: every slot-≥C tile is within ±20% of an earlier-pair product", () => {
    let collected = 0;
    for (const s of STRATEGIES) {
      const c = generateCandidateWithStrategy(s, 800, MAX);
      if (!c) continue;
      collected++;
      expect(
        everyTileNearEarlierProduct(c.numbers),
        `${s.name} numbers=${JSON.stringify(c.numbers)}`,
      ).toBe(true);
    }
    expect(collected).toBeGreaterThan(0);
  });

  it("predicate sanity: counts behave as expected at maxTile=12", () => {
    // All tiles fall inside SMALL_MAX so countSmall is always 6, and the
    // growth ratio cap is trivially satisfied within [2, 12].
    for (let i = 0; i < REG_SAMPLES; i++) {
      const b = generateBoard(MAX);
      expect(countSmall(b.numbers)).toBe(6);
      expect(maxGrowthRatio(b.numbers)).toBeLessThanOrEqual(2.5);
      expect(countTriples(b.numbers)).toBe(1);
      expect(countNearMisses(b.numbers, b.target)).toBeGreaterThanOrEqual(2);
      expect(isDistinctInRange(b.numbers, MAX)).toBe(true);
    }
  });
});

describe("game.ts: regular-mode bundle", () => {
  const REGULAR_TARGETS_SET = new Set([48, 60, 72, 80, 96, 120]);
  const REGULAR_PAIR_OPERAND_SET = new Set([6, 8, 10, 12]);
  const REGULAR_META_RESERVED_SET = new Set([
    6, 8, 10, 12, 48, 60, 72, 80, 96, 120,
  ]);

  it("produces a constrained meta + 6 sub-hexes whose answer pairs are kid-friendly", () => {
    for (let i = 0; i < 12; i++) {
      const bundle = generateBoardBundleForMode("regular");
      // Meta shape
      expect(bundle.meta.numbers).toHaveLength(6);
      expect(bundle.subs).toHaveLength(6);
      expect(REGULAR_TARGETS_SET.has(bundle.meta.target)).toBe(true);
      expect(REGULAR_PAIR_OPERAND_SET.has(bundle.meta.correctA)).toBe(true);
      expect(REGULAR_PAIR_OPERAND_SET.has(bundle.meta.correctB)).toBe(true);
      expect(bundle.meta.correctA * bundle.meta.correctB).toBe(bundle.meta.target);
      // Meta tiles bounded by the recursive cap.
      expect(bundle.meta.numbers.every((n) => n >= 2 && n <= 132)).toBe(true);
      // Each sub-hex aligns to its meta tile and uses a ≤12 answer pair.
      for (let j = 0; j < 6; j++) {
        const sub = bundle.subs[j]!;
        const tile = bundle.meta.numbers[j]!;
        expect(sub.target).toBe(tile);
        expect(sub.numbers).toContain(tile);
        expect(sub.correctA * sub.correctB).toBe(tile);
        expect(sub.correctA).toBeGreaterThanOrEqual(2);
        expect(sub.correctA).toBeLessThanOrEqual(12);
        expect(sub.correctB).toBeGreaterThanOrEqual(2);
        expect(sub.correctB).toBeLessThanOrEqual(12);
      }
    }
  });

  it("under the disjoint-filler constraint only T=48/60/80 reach the player", () => {
    // Documents and locks in the side effect noted in REGULAR_META_RESERVED's
    // doc comment in game.ts: with reserved values excluded from filler pools,
    // T = 72, 96, 120 cannot satisfy the meta `enoughNearMisses` predicate
    // (max attainable near-miss count = 1 across every legal filler combo,
    // predicate requires ≥2). generateRegularBundle's outer retry loop
    // re-rolls when one is picked, so every emitted bundle uses one of the
    // three strict-feasible targets. If a future predicate change makes
    // 72/96/120 reachable, this test should be updated, not deleted.
    const REACHABLE = new Set([48, 60, 80]);
    for (let i = 0; i < 300; i++) {
      const bundle = generateBoardBundleForMode("regular");
      expect(
        REACHABLE.has(bundle.meta.target),
        `bundle ${i} target=${bundle.meta.target} should be in {48,60,80}`,
      ).toBe(true);
    }
  });

  it("every regular-mode bundle has fillers disjoint from the reserved set", () => {
    // Hard invariant: the three non-anchor meta tiles in every Regular
    // bundle must lie outside REGULAR_META_RESERVED. This is the core
    // contract of the disjoint-filler change — kids must always see
    // throwaway sub-hexes whose answer values train them on times-table
    // products outside the operand set {6,8,10,12} and target set
    // {48,60,72,80,96,120}.
    for (let i = 0; i < 200; i++) {
      const bundle = generateBoardBundleForMode("regular");
      const anchors = new Set([
        bundle.meta.correctA,
        bundle.meta.correctB,
        bundle.meta.target,
      ]);
      const fillers = bundle.meta.numbers.filter((n) => !anchors.has(n));
      expect(fillers, `bundle ${i} numbers=${JSON.stringify(bundle.meta.numbers)}`)
        .toHaveLength(3);
      for (const f of fillers) {
        expect(
          REGULAR_META_RESERVED_SET.has(f),
          `bundle ${i} T=${bundle.meta.target} filler=${f} numbers=${JSON.stringify(bundle.meta.numbers)}`,
        ).toBe(false);
      }
    }
  });
});

describe("game.ts: generateBoardBundle", () => {
  it("returns a meta board plus exactly 6 sub-board entries aligned to meta tiles", () => {
    for (let i = 0; i < 8; i++) {
      const bundle = generateBoardBundle();
      expect(bundle.meta.numbers).toHaveLength(6);
      expect(bundle.subs).toHaveLength(6);
      for (let j = 0; j < 6; j++) {
        const sub = bundle.subs[j];
        const tile = bundle.meta.numbers[j]!;
        if (sub === null) {
          // Atomic tile (no factor pair) — no sub-puzzle.
          expect(hasFactorPair(tile)).toBe(false);
        } else {
          expect(sub.target).toBe(tile);
          expect(sub.numbers).toContain(tile);
          expect(sub.correctA * sub.correctB).toBe(tile);
        }
      }
    }
  });
});
