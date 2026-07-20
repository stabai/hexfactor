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
export declare const MAX_TILE_BY_MODE: Record<GameMode, number>;
export interface Strategy {
    readonly name: string;
    readonly answerSlot: 2 | 3 | 4 | 5;
    readonly answerPair: readonly [number, number];
    readonly weight: number;
}
export interface Board {
    target: number;
    numbers: number[];
    correctA: number;
    correctB: number;
    strategy: string;
}
/** Count valid (a, b, a*b) triples where all three are distinct tiles. */
export declare function countTriples(arr: readonly number[]): number;
/** Count tiles in the small range [1, SMALL_MAX]. */
export declare function countSmall(arr: readonly number[]): number;
/** All 6 tiles distinct integers in [2, maxTile]. */
export declare function isDistinctInRange(arr: readonly number[], maxTile?: number): boolean;
/**
 * Count "near-miss" pairs: non-answer pairs (x, y) whose product is within
 * 20% of some other tile z (z != x, z != y, z != x*y). These force the
 * player to actually compute candidate pairings rather than spot-the-pattern.
 */
export declare function countNearMisses(arr: readonly number[], target: number): number;
/**
 * Largest ratio between consecutive sorted tiles. Bounded growth means no
 * "tile A is tiny, tile B is huge" gap that lets the player rule out big
 * tiles as candidate factors.
 */
export declare function maxGrowthRatio(arr: readonly number[]): number;
export interface PredicateResult {
    distinctInRange: boolean;
    exactlyOneTriple: boolean;
    enoughSmalls: boolean;
    enoughNearMisses: boolean;
    growthBounded: boolean;
}
export declare function checkPredicates(numbers: readonly number[], target: number, maxTile?: number): PredicateResult;
export declare function passesAllPredicates(numbers: readonly number[], target: number, maxTile?: number): boolean;
/**
 * Test-facing invariant: every non-answer tile is within ±JITTER of some
 * earlier-pair product (the answer tile equals such a product exactly).
 * This is the design promise of the product-derived generator.
 */
export declare function everyTileNearEarlierProduct(numbersInSlotOrder: readonly number[]): boolean;
export declare const STRATEGIES: readonly Strategy[];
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
/**
 * Generate a slot-ordered candidate (tiles ascending, no shuffle). Retries
 * until either a valid candidate appears or the attempt budget is exhausted.
 * Exposed for tests that need to validate slot-order invariants.
 */
export declare function generateCandidateWithStrategy(strat: Strategy, attempts?: number, maxTile?: number): SlotOrderedCandidate | null;
/**
 * Try to produce a board using a single strategy. Returns the shuffled board
 * suitable for serving to the client.
 */
export declare function generateBoardWithStrategy(strat: Strategy, attempts?: number, maxTile?: number): Board | null;
/**
 * Top-level board generator. Picks a strategy by weighted random choice,
 * retries within that strategy, and falls back to other strategies if the
 * chosen one can't produce a passing board. Fallback order prefers the
 * same answer slot first so slot-level weights are preserved even when
 * some sub-strategies are infeasible.
 */
export declare function generateBoard(maxTile?: number): Board;
export declare function newId(prefix: string): string;
/**
 * Enumerate factor pairs (a, b) with 2 ≤ a < b, a * b = T, and b ≤ MAX_TILE.
 * Returns pairs in ascending-a order. Excludes a = b (would collide on tile)
 * and a = 1 (trivial / not allowed since tiles ≥ 2).
 */
export declare function findFactorPairs(T: number, maxTile?: number): [number, number][];
/** Quick feasibility check: T has ≥ 1 distinct-factor pair within range. */
export declare function hasFactorPair(T: number, maxTile?: number): boolean;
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
export declare function generateMiniBoardWithTarget(target: number, fillAttemptsPerPair?: number, maxTile?: number): Board | null;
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
 * Generate a meta board plus a mini-board for every one of its 6 tiles.
 * Guarantees all six sub-boards are present. Rejects/repairs meta boards
 * whose tiles can't all be turned into mini-boards.
 */
export declare function generateBoardBundle(maxOuterAttempts?: number, maxTile?: number): BoardBundle;
/** Allowed meta targets for regular mode (six "round" products). */
export declare const REGULAR_TARGETS: readonly number[];
/**
 * For each regular-mode meta target, the single allowed answer pair from
 * {6, 8, 10, 12}. Picked so each pair appears exactly once across the six
 * targets — i.e., kids see every (a, b) combination at the meta level over
 * a few games.
 */
export declare const REGULAR_PAIRS_BY_N: Readonly<Record<number, ReadonlyArray<readonly [number, number]>>>;
/**
 * Build a complete regular-mode bundle: a constrained meta board plus six
 * sub-hexes (one per meta tile, in the meta's shuffled order). Every
 * operand the player picks — at the meta level and at each sub-hex —
 * comes from {2..12}; only displayed tile values exceed 12.
 *
 * Empirically yields ~70%+ on the first attempt; 200 retries push that
 * to effectively 100%.
 */
export declare function generateRegularBundle(maxAttempts?: number): BoardBundle;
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
export declare function generateBoardBundleForMode(mode: GameMode, maxOuterAttempts?: number): BoardBundle;
//# sourceMappingURL=index.d.ts.map