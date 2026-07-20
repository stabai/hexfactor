import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, flipbooksTable, flipbookFramesTable, frameUnlocksTable } from "@workspace/db";
import {
  DebugGetFlipbookUnlocksParams,
  DebugSetFlipbookUnlocksParams,
  DebugSetFlipbookUnlocksBody,
  DebugDeleteFlipbookParams,
} from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { newId } from "@workspace/hexfactor-game";

const router: IRouter = Router();

async function loadState(userId: string, flipbookId: string) {
  const [book] = await db
    .select()
    .from(flipbooksTable)
    .where(eq(flipbooksTable.id, flipbookId))
    .limit(1);
  if (!book) return null;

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

  return {
    flipbookId: book.id,
    flipbookName: book.name,
    frames: frames.map((f) => ({
      frameId: f.id,
      position: f.position,
      name: f.name,
      mediaUrl: f.mediaUrl,
      mediaType: f.mediaType as "video" | "gif" | "url" | "image",
      unlocked: unlockedSet.has(f.id),
    })),
  };
}

router.get("/debug/flipbook-unlocks/:flipbookId", requireAuth, async (req, res, next) => {
  try {
    const { flipbookId } = DebugGetFlipbookUnlocksParams.parse(req.params);
    const state = await loadState(req.userId!, flipbookId);
    if (!state) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(state);
  } catch (err) {
    next(err);
  }
});

router.put("/debug/flipbook-unlocks/:flipbookId", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const { flipbookId } = DebugSetFlipbookUnlocksParams.parse(req.params);
    const body = DebugSetFlipbookUnlocksBody.parse(req.body);

    const frames = await db
      .select({ id: flipbookFramesTable.id })
      .from(flipbookFramesTable)
      .where(eq(flipbookFramesTable.flipbookId, flipbookId));
    if (frames.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const validIds = new Set(frames.map((f) => f.id));
    const targetIds = Array.from(
      new Set(body.unlockedFrameIds.filter((id) => validIds.has(id))),
    );

    await db.transaction(async (tx) => {
      await tx
        .delete(frameUnlocksTable)
        .where(
          and(
            eq(frameUnlocksTable.userId, userId),
            eq(frameUnlocksTable.flipbookId, flipbookId),
          ),
        );

      if (targetIds.length > 0) {
        await tx.insert(frameUnlocksTable).values(
          targetIds.map((frameId) => ({
            id: newId("unl"),
            userId,
            flipbookId,
            frameId,
          })),
        );
      }
    });

    const state = await loadState(userId, flipbookId);
    res.json(state);
  } catch (err) {
    next(err);
  }
});

router.delete("/debug/flipbooks/:flipbookId", requireAuth, async (req, res, next) => {
  try {
    const { flipbookId } = DebugDeleteFlipbookParams.parse(req.params);
    const result = await db
      .delete(flipbooksTable)
      .where(eq(flipbooksTable.id, flipbookId))
      .returning({ id: flipbooksTable.id });
    if (result.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ deleted: true, id: result[0]!.id });
  } catch (err) {
    next(err);
  }
});

export default router;
