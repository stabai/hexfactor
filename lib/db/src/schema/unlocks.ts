import { pgTable, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { flipbookFramesTable, flipbooksTable } from "./flipbooks";

export const frameUnlocksTable = pgTable(
  "frame_unlocks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    flipbookId: text("flipbook_id")
      .notNull()
      .references(() => flipbooksTable.id, { onDelete: "cascade" }),
    frameId: text("frame_id")
      .notNull()
      .references(() => flipbookFramesTable.id, { onDelete: "cascade" }),
    sessionId: text("session_id"),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("frame_unlocks_user_frame_idx").on(t.userId, t.frameId),
    index("frame_unlocks_user_idx").on(t.userId),
    index("frame_unlocks_user_book_idx").on(t.userId, t.flipbookId),
  ],
);

export type FrameUnlock = typeof frameUnlocksTable.$inferSelect;
