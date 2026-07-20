import { Router, type IRouter } from "express";
import { db, flipbooksTable, flipbookFramesTable, frameUnlocksTable } from "@workspace/db";
import { and, eq, ilike, sql, desc, inArray } from "drizzle-orm";
import {
  CreateFlipbookBody,
  GetFlipbookParams,
  SearchFlipbooksQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { newId } from "@workspace/hexfactor-game";

const router: IRouter = Router();

async function summarizeForUser(
  userId: string,
  books: { id: string; name: string; number: number; createdAt: Date }[],
) {
  if (books.length === 0) return [];
  const ids = books.map((b) => b.id);
  const totals = await db
    .select({ flipbookId: flipbookFramesTable.flipbookId, c: sql<number>`count(*)::int` })
    .from(flipbookFramesTable)
    .where(inArray(flipbookFramesTable.flipbookId, ids))
    .groupBy(flipbookFramesTable.flipbookId);
  const unlocked = await db
    .select({ flipbookId: frameUnlocksTable.flipbookId, c: sql<number>`count(*)::int` })
    .from(frameUnlocksTable)
    .where(
      and(eq(frameUnlocksTable.userId, userId), inArray(frameUnlocksTable.flipbookId, ids)),
    )
    .groupBy(frameUnlocksTable.flipbookId);

  const totalMap = new Map(totals.map((t) => [t.flipbookId, t.c]));
  const unlockedMap = new Map(unlocked.map((u) => [u.flipbookId, u.c]));

  return books.map((b) => {
    const totalFrames = totalMap.get(b.id) ?? 0;
    const unlockedCount = unlockedMap.get(b.id) ?? 0;
    return {
      id: b.id,
      number: b.number,
      name: b.name,
      totalFrames,
      unlockedCount,
      complete: totalFrames > 0 && unlockedCount >= totalFrames,
      createdAt: b.createdAt,
    };
  });
}

router.get("/flipbooks", requireAuth, async (req, res, next) => {
  try {
    const params = SearchFlipbooksQueryParams.parse(req.query);
    const filters = [];
    if (params.q) filters.push(ilike(flipbooksTable.name, `%${params.q}%`));
    if (params.number !== undefined && params.number !== null)
      filters.push(eq(flipbooksTable.number, params.number));
    const where = filters.length ? and(...filters) : undefined;
    const books = await db
      .select({
        id: flipbooksTable.id,
        name: flipbooksTable.name,
        number: flipbooksTable.number,
        createdAt: flipbooksTable.createdAt,
      })
      .from(flipbooksTable)
      .where(where as never)
      .orderBy(desc(flipbooksTable.createdAt))
      .limit(50);
    res.json(await summarizeForUser(req.userId!, books));
  } catch (err) {
    next(err);
  }
});

router.get("/flipbooks/popular", requireAuth, async (req, res, next) => {
  try {
    const TARGET = 10;
    const top = await db
      .select({
        flipbookId: frameUnlocksTable.flipbookId,
        c: sql<number>`count(*)::int`,
      })
      .from(frameUnlocksTable)
      .groupBy(frameUnlocksTable.flipbookId)
      .orderBy(desc(sql`count(*)`))
      .limit(TARGET);

    const order = new Map(top.map((t, i) => [t.flipbookId, i]));
    let books: { id: string; name: string; number: number; createdAt: Date }[] = [];

    if (top.length > 0) {
      const ids = top.map((t) => t.flipbookId);
      const rows = await db
        .select({
          id: flipbooksTable.id,
          name: flipbooksTable.name,
          number: flipbooksTable.number,
          createdAt: flipbooksTable.createdAt,
        })
        .from(flipbooksTable)
        .where(inArray(flipbooksTable.id, ids));
      books = rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    }

    if (books.length < TARGET) {
      const have = new Set(books.map((b) => b.id));
      const fillerQuery = db
        .select({
          id: flipbooksTable.id,
          name: flipbooksTable.name,
          number: flipbooksTable.number,
          createdAt: flipbooksTable.createdAt,
        })
        .from(flipbooksTable)
        .orderBy(sql`random()`)
        .limit(TARGET);
      const fillers = await fillerQuery;
      for (const f of fillers) {
        if (books.length >= TARGET) break;
        if (!have.has(f.id)) {
          books.push(f);
          have.add(f.id);
        }
      }
    }

    res.json(await summarizeForUser(req.userId!, books));
  } catch (err) {
    next(err);
  }
});

router.get("/flipbooks/mine", requireAuth, async (req, res, next) => {
  try {
    const books = await db
      .select({
        id: flipbooksTable.id,
        name: flipbooksTable.name,
        number: flipbooksTable.number,
        createdAt: flipbooksTable.createdAt,
      })
      .from(flipbooksTable)
      .where(eq(flipbooksTable.ownerUserId, req.userId!))
      .orderBy(desc(flipbooksTable.createdAt));
    res.json(await summarizeForUser(req.userId!, books));
  } catch (err) {
    next(err);
  }
});

router.get("/flipbooks/unlocked", requireAuth, async (req, res, next) => {
  try {
    const ownedIds = await db
      .selectDistinct({ flipbookId: frameUnlocksTable.flipbookId })
      .from(frameUnlocksTable)
      .where(eq(frameUnlocksTable.userId, req.userId!));
    if (ownedIds.length === 0) {
      res.json([]);
      return;
    }
    const ids = ownedIds.map((r) => r.flipbookId);
    const books = await db
      .select({
        id: flipbooksTable.id,
        name: flipbooksTable.name,
        number: flipbooksTable.number,
        createdAt: flipbooksTable.createdAt,
      })
      .from(flipbooksTable)
      .where(inArray(flipbooksTable.id, ids))
      .orderBy(desc(flipbooksTable.createdAt));
    res.json(await summarizeForUser(req.userId!, books));
  } catch (err) {
    next(err);
  }
});

router.get("/flipbooks/:flipbookId", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const { flipbookId } = GetFlipbookParams.parse(req.params);

    const [book] = await db
      .select()
      .from(flipbooksTable)
      .where(eq(flipbooksTable.id, flipbookId))
      .limit(1);
    if (!book) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const frames = await db
      .select()
      .from(flipbookFramesTable)
      .where(eq(flipbookFramesTable.flipbookId, flipbookId))
      .orderBy(flipbookFramesTable.position);

    const unlocks = await db
      .select({ frameId: frameUnlocksTable.frameId })
      .from(frameUnlocksTable)
      .where(
        and(eq(frameUnlocksTable.userId, userId), eq(frameUnlocksTable.flipbookId, flipbookId)),
      );
    const unlockedSet = new Set(unlocks.map((u) => u.frameId));

    const totalFrames = frames.length;
    const unlockedCount = unlockedSet.size;

    res.json({
      id: book.id,
      number: book.number,
      name: book.name,
      totalFrames,
      unlockedCount,
      complete: totalFrames > 0 && unlockedCount >= totalFrames,
      createdAt: book.createdAt,
      frames: frames.map((f) => {
        const unlocked = unlockedSet.has(f.id);
        return {
          position: f.position,
          unlocked,
          frameId: unlocked ? f.id : null,
          name: unlocked ? f.name : null,
          mediaUrl: unlocked ? f.mediaUrl : null,
          mediaType: unlocked ? (f.mediaType as "video" | "gif" | "url" | "image") : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/flipbooks", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const body = CreateFlipbookBody.parse(req.body);
    const id = newId("fb");
    const [created] = await db
      .insert(flipbooksTable)
      .values({ id, name: body.name, ownerUserId: userId })
      .returning();
    if (!created) {
      res.status(500).json({ error: "Failed to create" });
      return;
    }

    const frameRows = body.frames.map((f, i) => ({
      id: newId("fr"),
      flipbookId: id,
      position: i + 1,
      name: f.name,
      mediaUrl: f.mediaUrl,
      mediaType: f.mediaType,
    }));
    if (frameRows.length > 0) {
      await db.insert(flipbookFramesTable).values(frameRows);
    }

    res.json({
      id: created.id,
      number: created.number,
      name: created.name,
      totalFrames: frameRows.length,
      unlockedCount: 0,
      complete: false,
      createdAt: created.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
