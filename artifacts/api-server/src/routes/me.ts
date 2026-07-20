import { Router, type IRouter } from "express";
import { db, gameSessionsTable, flipbooksTable, flipbookFramesTable, frameUnlocksTable, userPreferencesTable } from "@workspace/db";
import { and, eq, sql, desc } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { SetMyCurrentFlipbookBody } from "@workspace/api-zod";

const router: IRouter = Router();

const DEFAULT_FLIPBOOK_ID = "fb_seed_2_whk5el"; // Galloping Horse

router.get("/me/current-flipbook", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const prefRow = await db
      .select({ currentFlipbookId: userPreferencesTable.currentFlipbookId })
      .from(userPreferencesTable)
      .where(eq(userPreferencesTable.userId, userId))
      .limit(1);
    const id = prefRow[0]?.currentFlipbookId ?? DEFAULT_FLIPBOOK_ID;
    const bookRows = await db
      .select({ id: flipbooksTable.id, name: flipbooksTable.name, number: flipbooksTable.number })
      .from(flipbooksTable)
      .where(eq(flipbooksTable.id, id))
      .limit(1);
    const book = bookRows[0];
    if (!book) {
      res.json({ flipbookId: null, name: null, number: null });
      return;
    }
    res.json({ flipbookId: book.id, name: book.name, number: book.number });
  } catch (err) {
    next(err);
  }
});

router.put("/me/current-flipbook", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const body = SetMyCurrentFlipbookBody.parse(req.body);
    const bookRows = await db
      .select({ id: flipbooksTable.id, name: flipbooksTable.name, number: flipbooksTable.number })
      .from(flipbooksTable)
      .where(eq(flipbooksTable.id, body.flipbookId))
      .limit(1);
    const book = bookRows[0];
    if (!book) {
      res.status(404).json({ error: "Flipbook not found" });
      return;
    }
    await db
      .insert(userPreferencesTable)
      .values({ userId, currentFlipbookId: book.id })
      .onConflictDoUpdate({
        target: userPreferencesTable.userId,
        set: { currentFlipbookId: book.id, updatedAt: new Date() },
      });
    res.json({ flipbookId: book.id, name: book.name, number: book.number });
  } catch (err) {
    next(err);
  }
});

router.get("/me/dashboard", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;

    const [boardsRow] = await db
      .select({ c: sql<number>`count(*)::int`, avg: sql<number>`coalesce(avg(duration_ms),0)::float` })
      .from(gameSessionsTable)
      .where(and(eq(gameSessionsTable.userId, userId), eq(gameSessionsTable.completed, true)));

    const [recentAvgRow] = await db
      .select({ avg: sql<number>`coalesce(avg(duration_ms),0)::float` })
      .from(gameSessionsTable)
      .where(
        and(
          eq(gameSessionsTable.userId, userId),
          eq(gameSessionsTable.completed, true),
          sql`${gameSessionsTable.completedAt} > now() - interval '7 days'`,
        ),
      );

    const [unlocksRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(frameUnlocksTable)
      .where(eq(frameUnlocksTable.userId, userId));

    // Per-flipbook progress for completed/in-progress counts
    const perBook = await db
      .select({
        flipbookId: frameUnlocksTable.flipbookId,
        unlocked: sql<number>`count(*)::int`,
      })
      .from(frameUnlocksTable)
      .where(eq(frameUnlocksTable.userId, userId))
      .groupBy(frameUnlocksTable.flipbookId);

    let completed = 0;
    let inProgress = 0;
    if (perBook.length > 0) {
      const ids = perBook.map((b) => b.flipbookId);
      const totals = await db
        .select({ flipbookId: flipbookFramesTable.flipbookId, total: sql<number>`count(*)::int` })
        .from(flipbookFramesTable)
        .where(sql`${flipbookFramesTable.flipbookId} = ANY(${ids})`)
        .groupBy(flipbookFramesTable.flipbookId);
      const totalMap = new Map(totals.map((t) => [t.flipbookId, t.total]));
      for (const b of perBook) {
        const total = totalMap.get(b.flipbookId) ?? 0;
        if (total > 0 && b.unlocked >= total) completed++;
        else inProgress++;
      }
    }

    // Weekly stats for last 12 weeks
    const weekly = await db.execute(sql`
      WITH weeks AS (
        SELECT generate_series(
          date_trunc('week', now() - interval '11 weeks'),
          date_trunc('week', now()),
          interval '1 week'
        )::date AS week_start
      ),
      board_counts AS (
        SELECT date_trunc('week', completed_at)::date AS w,
               count(*)::int AS boards,
               coalesce(avg(duration_ms),0)::float AS avg_ms
        FROM game_sessions
        WHERE user_id = ${userId} AND completed = true AND completed_at IS NOT NULL
        GROUP BY 1
      ),
      unlock_counts AS (
        SELECT date_trunc('week', unlocked_at)::date AS w,
               count(*)::int AS frames
        FROM frame_unlocks
        WHERE user_id = ${userId}
        GROUP BY 1
      )
      SELECT w.week_start,
             coalesce(bc.boards, 0)::int AS boards_completed,
             coalesce(uc.frames, 0)::int AS frames_unlocked,
             coalesce(bc.avg_ms, 0)::float / 1000.0 AS average_seconds
      FROM weeks w
      LEFT JOIN board_counts bc ON bc.w = w.week_start
      LEFT JOIN unlock_counts uc ON uc.w = w.week_start
      ORDER BY w.week_start ASC
    `);

    const weeklyArr = (weekly.rows as Array<{
      week_start: Date | string;
      boards_completed: number;
      frames_unlocked: number;
      average_seconds: number;
    }>).map((r) => ({
      weekStart: typeof r.week_start === "string" ? r.week_start : r.week_start.toISOString().slice(0, 10),
      boardsCompleted: Number(r.boards_completed),
      framesUnlocked: Number(r.frames_unlocked),
      averageSeconds: Number(r.average_seconds),
    }));

    res.json({
      totalCompletedBoards: boardsRow?.c ?? 0,
      totalUnlockedFrames: unlocksRow?.c ?? 0,
      completedFlipbooks: completed,
      inProgressFlipbooks: inProgress,
      averageBoardSeconds: (boardsRow?.avg ?? 0) / 1000,
      recentAverageBoardSeconds: (recentAvgRow?.avg ?? 0) / 1000,
      weekly: weeklyArr,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me/recent-unlocks", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const rows = await db
      .select({
        frameId: frameUnlocksTable.frameId,
        flipbookId: flipbooksTable.id,
        flipbookName: flipbooksTable.name,
        flipbookNumber: flipbooksTable.number,
        position: flipbookFramesTable.position,
        name: flipbookFramesTable.name,
        mediaUrl: flipbookFramesTable.mediaUrl,
        mediaType: flipbookFramesTable.mediaType,
        unlockedAt: frameUnlocksTable.unlockedAt,
      })
      .from(frameUnlocksTable)
      .innerJoin(flipbooksTable, eq(flipbooksTable.id, frameUnlocksTable.flipbookId))
      .innerJoin(flipbookFramesTable, eq(flipbookFramesTable.id, frameUnlocksTable.frameId))
      .where(eq(frameUnlocksTable.userId, userId))
      .orderBy(desc(frameUnlocksTable.unlockedAt))
      .limit(20);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

export default router;
