import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { flipbooksTable } from "./flipbooks";

export const userPreferencesTable = pgTable("user_preferences", {
  userId: text("user_id").primaryKey(),
  currentFlipbookId: text("current_flipbook_id").references(() => flipbooksTable.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type UserPreferences = typeof userPreferencesTable.$inferSelect;
