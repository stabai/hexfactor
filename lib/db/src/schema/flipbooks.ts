import { pgTable, text, serial, integer, timestamp, index } from "drizzle-orm/pg-core";

export const flipbooksTable = pgTable(
  "flipbooks",
  {
    id: text("id").primaryKey(),
    number: serial("number").notNull(),
    name: text("name").notNull(),
    ownerUserId: text("owner_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("flipbooks_name_idx").on(t.name), index("flipbooks_number_idx").on(t.number)],
);

export type Flipbook = typeof flipbooksTable.$inferSelect;

export const flipbookFramesTable = pgTable(
  "flipbook_frames",
  {
    id: text("id").primaryKey(),
    flipbookId: text("flipbook_id")
      .notNull()
      .references(() => flipbooksTable.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    mediaUrl: text("media_url").notNull(),
    mediaType: text("media_type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("flipbook_frames_flipbook_idx").on(t.flipbookId)],
);

export type FlipbookFrame = typeof flipbookFramesTable.$inferSelect;
