import { Router, type IRouter } from "express";
import { db, gameSessionsTable, flipbooksTable, flipbookFramesTable, frameUnlocksTable, userPreferencesTable, type SubBoardData } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";

const DEFAULT_FLIPBOOK_ID = "fb_seed_2_whk5el"; // Galloping Horse
import {
  StartGameSessionBody,
  SubmitAnswerBody,
  SubmitAnswerParams,
  SubmitSubAnswerBody,
  SubmitSubAnswerParams,
} from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { generateBoardBundleForMode, newId, type GameMode } from "@workspace/hexfactor-game";

const router: IRouter = Router();

router.post("/game/start", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    // Body is optional; default to regular mode (the recursive default for
    // new players — practice is opt-in for kids who want a single hex).
    const body = StartGameSessionBody.parse(req.body ?? {});
    const mode: GameMode = body.mode ?? "regular";
    const { meta, subs } = generateBoardBundleForMode(mode);
    const id = newId("sess");

    const subBoardsForDb: SubBoardData[] | null =
      subs.length === 0
        ? null
        : subs.map((s) => ({
            target: s.target,
            numbers: s.numbers,
            correctA: s.correctA,
            correctB: s.correctB,
          }));

    // Practice mode has no sub-puzzles; pre-mark the gate as satisfied so the
    // existing meta-answer endpoint accepts the user's answer directly.
    const subSolvedForDb =
      subs.length === 0
        ? [true, true, true, true, true, true]
        : [false, false, false, false, false, false];

    await db.insert(gameSessionsTable).values({
      id,
      userId,
      mode,
      target: meta.target,
      numbers: meta.numbers,
      correctA: meta.correctA,
      correctB: meta.correctB,
      subBoards: subBoardsForDb,
      subSolved: subSolvedForDb,
    });

    res.json({
      sessionId: id,
      mode,
      meta: { target: meta.target, numbers: meta.numbers },
      subs: subs.map((s) => ({ target: s.target, numbers: s.numbers })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/game/sessions/:sessionId/sub-answer", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const { sessionId } = SubmitSubAnswerParams.parse(req.params);
    const body = SubmitSubAnswerBody.parse(req.body);

    const [session] = await db
      .select()
      .from(gameSessionsTable)
      .where(and(eq(gameSessionsTable.id, sessionId), eq(gameSessionsTable.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    const subs = session.subBoards;
    const solved = session.subSolved ?? [false, false, false, false, false, false];
    const slot = body.slotIndex;
    if (!subs || slot < 0 || slot >= subs.length) {
      res.status(400).json({ error: "Invalid slotIndex" });
      return;
    }

    const sub = subs[slot]!;
    const correct =
      body.a * body.b === sub.target &&
      ((body.a === sub.correctA && body.b === sub.correctB) ||
        (body.a === sub.correctB && body.b === sub.correctA));

    if (!correct) {
      res.json({ correct: false, slotIndex: slot, allSubsSolved: solved.every((x) => x) });
      return;
    }

    const nextSolved = [...solved];
    nextSolved[slot] = true;
    const allSubsSolved = nextSolved.every((x) => x);

    if (!solved[slot]) {
      await db
        .update(gameSessionsTable)
        .set({ subSolved: nextSolved })
        .where(eq(gameSessionsTable.id, sessionId));
    }

    res.json({ correct: true, slotIndex: slot, allSubsSolved });
  } catch (err) {
    next(err);
  }
});

router.post("/game/sessions/:sessionId/answer", requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId!;
    const { sessionId } = SubmitAnswerParams.parse(req.params);
    const body = SubmitAnswerBody.parse(req.body);

    const [session] = await db
      .select()
      .from(gameSessionsTable)
      .where(and(eq(gameSessionsTable.id, sessionId), eq(gameSessionsTable.userId, userId)))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (session.completed) {
      res.json({ correct: false, flipbookComplete: false });
      return;
    }

    const subSolvedArr = session.subSolved ?? [];
    if (subSolvedArr.length !== 6 || !subSolvedArr.every((x) => x === true)) {
      res.status(409).json({
        error: "All sub-boards must be solved before answering the meta board",
        correct: false,
        flipbookComplete: false,
      });
      return;
    }

    const correct =
      body.a * body.b === session.target &&
      ((body.a === session.correctA && body.b === session.correctB) ||
        (body.a === session.correctB && body.b === session.correctA));

    if (!correct) {
      res.json({ correct: false, flipbookComplete: false });
      return;
    }

    await db
      .update(gameSessionsTable)
      .set({
        completed: true,
        completedAt: new Date(),
        durationMs: Math.max(0, Math.round(body.elapsedMs ?? 0)),
      })
      .where(eq(gameSessionsTable.id, sessionId));

    const prefRow = await db
      .select({ currentFlipbookId: userPreferencesTable.currentFlipbookId })
      .from(userPreferencesTable)
      .where(eq(userPreferencesTable.userId, userId))
      .limit(1);
    const currentFlipbookId = prefRow[0]?.currentFlipbookId ?? DEFAULT_FLIPBOOK_ID;
    const currentBookRows = await db
      .select({ id: flipbooksTable.id, name: flipbooksTable.name, number: flipbooksTable.number })
      .from(flipbooksTable)
      .where(eq(flipbooksTable.id, currentFlipbookId))
      .limit(1);

    let unlockPayload: {
      frameId: string;
      flipbookId: string;
      flipbookName: string;
      flipbookNumber: number;
      position: number;
      totalFrames: number;
      unlockedCount: number;
      name: string;
      mediaUrl: string;
      mediaType: string;
    } | null = null;
    let flipbookComplete = false;

    // Practice mode is pure drill — no card-unlock reward. The session is
    // still marked completed above so dashboard stats reflect the play.
    const book = session.mode === "practice" ? undefined : currentBookRows[0];
    if (book) {
      const lockedFrames = await db
        .select()
        .from(flipbookFramesTable)
        .where(
          and(
            eq(flipbookFramesTable.flipbookId, book.id),
            sql`${flipbookFramesTable.id} NOT IN (
              SELECT frame_id FROM frame_unlocks WHERE user_id = ${userId} AND flipbook_id = ${book.id}
            )`,
          ),
        );

      const totalFramesRow = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(flipbookFramesTable)
        .where(eq(flipbookFramesTable.flipbookId, book.id));
      const totalFrames = totalFramesRow[0]?.c ?? 0;

      if (lockedFrames.length === 0) {
        flipbookComplete = totalFrames > 0;
      } else {
        const pick = lockedFrames[Math.floor(Math.random() * lockedFrames.length)]!;
        const unlockId = newId("unl");
        await db.insert(frameUnlocksTable).values({
          id: unlockId,
          userId,
          flipbookId: book.id,
          frameId: pick.id,
          sessionId,
        });

        const unlockedRow = await db
          .select({ c: sql<number>`count(*)::int` })
          .from(frameUnlocksTable)
          .where(and(eq(frameUnlocksTable.userId, userId), eq(frameUnlocksTable.flipbookId, book.id)));
        const unlockedCount = unlockedRow[0]?.c ?? 0;
        flipbookComplete = totalFrames > 0 && unlockedCount >= totalFrames;

        unlockPayload = {
          frameId: pick.id,
          flipbookId: book.id,
          flipbookName: book.name,
          flipbookNumber: book.number,
          position: pick.position,
          totalFrames,
          unlockedCount,
          name: pick.name,
          mediaUrl: pick.mediaUrl,
          mediaType: pick.mediaType,
        };
      }
    }

    res.json({ correct: true, unlockedFrame: unlockPayload, flipbookComplete });
  } catch (err) {
    next(err);
  }
});

export default router;
