import { pgTable, text, integer, timestamp, jsonb, boolean, index } from "drizzle-orm/pg-core";

export interface SubBoardData {
  target: number;
  numbers: number[];
  correctA: number;
  correctB: number;
}

export type GameModeColumn = "practice" | "regular" | "expert";

export const gameSessionsTable = pgTable(
  "game_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    /**
     * Difficulty mode the session was started in.
     * - "practice": single hex, every tile ≤ 12, no card-unlock reward.
     *   Pure times-table drill for kids learning multiplication.
     * - "regular": recursive hex-of-hexes with constrained meta target
     *   (N ∈ {48, 60, 72, 80, 96, 120}), answer pair from {6, 8, 10, 12};
     *   meta and sub-hex tiles up to 132. Awards a card on completion.
     * - "expert": full recursive bundle, tiles up to 132, no constraint
     *   on the meta target. Awards a card on completion.
     * In-progress sessions stay on whatever mode they started.
     * Default "expert" matches the historical behavior for legacy rows.
     */
    mode: text("mode").$type<GameModeColumn>().default("expert").notNull(),
    target: integer("target").notNull(),
    numbers: jsonb("numbers").$type<number[]>().notNull(),
    correctA: integer("correct_a").notNull(),
    correctB: integer("correct_b").notNull(),
    /**
     * Six mini-boards, one per meta tile. `subBoards[i]` corresponds to
     * meta tile at `numbers[i]` (its target equals that value). Always six
     * entries for sessions created after the recursive sub-puzzles release;
     * may be null for legacy sessions.
     */
    subBoards: jsonb("sub_boards").$type<SubBoardData[]>(),
    /**
     * Length-6 boolean array tracking which sub-boards the user has solved.
     * Solving the meta board requires all six entries to be true.
     */
    subSolved: jsonb("sub_solved").$type<boolean[]>(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    durationMs: integer("duration_ms"),
    completed: boolean("completed").default(false).notNull(),
  },
  (t) => [
    index("game_sessions_user_idx").on(t.userId),
    index("game_sessions_completed_idx").on(t.userId, t.completedAt),
  ],
);

export type GameSession = typeof gameSessionsTable.$inferSelect;
