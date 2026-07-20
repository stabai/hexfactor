import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import {
  getGetMyDashboardQueryKey,
  getGetMyRecentUnlocksQueryKey,
  getGetFlipbookQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { SignInButton, SignUpButton } from "@clerk/react";
import { ChevronLeft, ChevronRight, Hexagon } from "lucide-react";
import { useGameEngine } from "@/lib/useGameEngine";
import { readGuestBoardsSolved } from "@/lib/guestGame";
import MarketingHome from "@/components/MarketingHome";

const tileColors = ["bg-blue-500 text-white"];

const HEX_CLIP =
  "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)";

// Layout constants for the hex-of-hexes stage.
const BOARD_PX = 420; // size of one hex board
const SATELLITE_RADIUS = 760; // distance from mega to each sub board
const ZOOM_OUT_SCALE = 0.2;

function getMediaUrl(url: string, basePath: string) {
  if (url.startsWith("/objects/")) return `${basePath}/api/storage${url}`;
  return url;
}

interface BoardData {
  target: number;
  numbers: number[];
}

interface BundleData {
  sessionId: string;
  mega: BoardData;
  subs: BoardData[];
}

interface BoardState {
  selected: number[];
  productIndex: number | null;
  solved: boolean;
}

const newBoardState = (): BoardState => ({
  selected: [],
  productIndex: null,
  solved: false,
});

// Hex positions for a pointy-top hex; shared by tile-in-board placement and
// the mega-board's six satellite slots.
const hexUnitPositions = Array.from({ length: 6 }, (_, i) => {
  const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

type GameMode = "practice" | "regular" | "expert";
const MODE_STORAGE_KEY = "hexfactor:mode";

function loadInitialMode(): GameMode {
  if (typeof window === "undefined") return "regular";
  const stored = window.localStorage.getItem(MODE_STORAGE_KEY);
  if (stored === "practice" || stored === "expert" || stored === "regular") {
    return stored;
  }
  return "regular";
}

const MODE_LABEL: Record<GameMode, string> = {
  practice: "Practice Mode",
  regular: "Regular Mode",
  expert: "Expert Mode",
};

export default function Play() {
  const queryClient = useQueryClient();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const engine = useGameEngine();
  const { startSession, submitAnswer, submitSubAnswer, isGuest } = engine;

  // Mode preference for the *next* game start. Switching while a board is in
  // progress doesn't change the current session — that's intentional so kids
  // don't accidentally lose context mid-puzzle.
  const [nextMode, setNextMode] = useState<GameMode>(loadInitialMode);
  // Mode the *current* bundle was started with — comes back from the server
  // so we never have to re-derive it client-side.
  const [currentMode, setCurrentMode] = useState<GameMode>(loadInitialMode);

  const updateNextMode = useCallback((m: GameMode) => {
    setNextMode(m);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(MODE_STORAGE_KEY, m);
    }
  }, []);

  const [bundle, setBundle] = useState<BundleData | null>(null);
  // Records which engine (guest vs API) the active session was started under,
  // so we can detect an auth flip mid-session (sign-in via Clerk modal during
  // a celebration, sign-out, etc.). The session id belongs to one backend; if
  // the engine changes, subsequent submits would hit the wrong backend, so we
  // discard the bundle and send the player back to the mode picker.
  const [sessionIsGuest, setSessionIsGuest] = useState<boolean | null>(null);
  // If the player clicks a mode button before Clerk has finished loading
  // (engine.isReady === false), we queue the requested mode here and fire it
  // as soon as the engine is ready. This gives instant feedback while still
  // routing through the correct (guest vs server) engine.
  const [pendingMode, setPendingMode] = useState<GameMode | null>(null);
  const [subStates, setSubStates] = useState<BoardState[]>(() =>
    Array.from({ length: 6 }, newBoardState),
  );
  const [subSolved, setSubSolved] = useState<boolean[]>(() =>
    Array.from({ length: 6 }, () => false),
  );
  const [megaState, setMegaState] = useState<BoardState>(newBoardState);
  // -1 = mega hex focused, 0..5 = corresponding sub-hex focused.
  const [focusedSlot, setFocusedSlot] = useState<number>(0);
  const [unlockData, setUnlockData] = useState<any>(null);
  // Guests carry a localStorage-backed counter; signed-in users start at 0
  // for this session (the dashboard shows the all-time number elsewhere).
  const [boardsSolved, setBoardsSolved] = useState<number>(() =>
    isGuest ? readGuestBoardsSolved() : 0,
  );

  // If a guest signs in mid-session (or vice-versa) keep the HUD's local
  // counter consistent with the engine they're now playing under.
  useEffect(() => {
    setBoardsSolved(isGuest ? readGuestBoardsSolved() : 0);
  }, [isGuest]);

  const startTime = useRef(performance.now());

  const allSubsSolved = subSolved.every((s) => s);

  const resetBoardState = useCallback(() => {
    setBundle(null);
    setSessionIsGuest(null);
    setSubStates(Array.from({ length: 6 }, newBoardState));
    setSubSolved(Array.from({ length: 6 }, () => false));
    setMegaState(newBoardState());
    setFocusedSlot(-1);
    setUnlockData(null);
  }, []);

  // Auth flip mid-session protection: if the engine changes (guest ↔ signed-in)
  // while a board is active, the current sessionId no longer belongs to the
  // engine we'd dispatch through next, so submits would silently break. Drop
  // the bundle and bring the user back to the mode picker.
  useEffect(() => {
    if (sessionIsGuest === null) return;
    if (!engine.isReady) return;
    if (sessionIsGuest !== engine.isGuest) {
      resetBoardState();
    }
  }, [engine.isReady, engine.isGuest, sessionIsGuest, resetBoardState]);

  // "Start a new board" — discards the current bundle and returns to the
  // mode-selection screen. The picker defaults to whatever mode they just
  // played, so confirming with Start Game is a one-click "play again".
  const returnToModeSelect = useCallback(() => {
    resetBoardState();
    setNextMode(currentMode);
  }, [resetBoardState, currentMode]);

  // Pass `mode` explicitly to avoid the stale-closure problem when callers
  // want to start a session in a mode they just selected (state updates
  // aren't yet visible in the closure on this render).
  //
  // `startSession` is included in deps so that when the engine swaps
  // implementation (e.g. Clerk finishes loading and we transition from the
  // pre-load API path to the guest path) we pick up the new `.mutate` and
  // don't accidentally call the wrong backend.
  const initSession = useCallback(
    (mode?: GameMode) => {
      // Guard against a pre-auth race: until Clerk has resolved the session
      // we don't know which engine (guest vs server) to dispatch through.
      // Instead of dropping the click, queue the requested mode and let the
      // effect below fire it the moment the engine is ready. This keeps the
      // mode buttons feeling responsive on a cold load without ever 401'ing.
      if (!engine.isReady) {
        setPendingMode(mode ?? nextMode);
        return;
      }
      const launchMode = mode ?? nextMode;
      // We're about to launch synchronously — clear any queued mode so the
      // drain effect can't later fire a stale earlier choice on top of this
      // session (race: user clicked Practice while !ready, then clicked
      // Expert exactly when Clerk became ready).
      setPendingMode(null);
      resetBoardState();
      setTimeout(() => {
        setFocusedSlot((current) => (current === -1 ? 0 : current));
      }, 1000);
      if (mode && mode !== nextMode) updateNextMode(mode);
      startSession.mutate(
        { data: { mode: launchMode } },
        {
          onSuccess: (session) => {
            setBundle({
              sessionId: session.sessionId,
              mega: session.meta,
              subs: session.subs,
            });
            // Pin the session to the engine that just produced it (see the
            // mid-session auth-flip effect above).
            setSessionIsGuest(engine.isGuest);
            // Trust the server's echoed mode rather than assuming our local
            // request won the race (in case they clicked something mid-flight).
            setCurrentMode(session.mode ?? launchMode);
            startTime.current = performance.now();
          },
        },
      );
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [nextMode, startSession, engine.isReady, engine.isGuest],
  );

  // Drain a queued mode click as soon as Clerk finishes loading.
  useEffect(() => {
    if (!engine.isReady) return;
    if (pendingMode === null) return;
    const m = pendingMode;
    setPendingMode(null);
    initSession(m);
  }, [engine.isReady, pendingMode, initSession]);

  // Intentionally do NOT auto-start a session. Visiting / or /play should
  // always land on the mode-picker so the player can pick their difficulty
  // before each fresh session.
  //
  // Exception: legacy deep links of the form `?mode=...` (e.g. saved
  // bookmarks) still auto-launch. We route them through the same pendingMode
  // queue as user clicks rather than calling initSession directly, so:
  //   - explicit user clicks always win (the click overwrites pendingMode),
  //   - the drain effect is the single launcher and can't double-fire.
  // Runs once on mount; the URL is stripped so a refresh won't restart.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("mode");
    if (requested === "practice" || requested === "regular" || requested === "expert") {
      autoStartedRef.current = true;
      const url = new URL(window.location.href);
      url.searchParams.delete("mode");
      window.history.replaceState({}, "", url.toString());
      // Only seed if the user hasn't already queued a different mode.
      setPendingMode((current) => current ?? requested);
    }
  }, []);

  const findNextUnsolvedClockwise = useCallback(
    (from: number, solvedArr: boolean[]): number => {
      for (let step = 1; step <= 6; step++) {
        const idx = (from + step) % 6;
        if (!solvedArr[idx]) return idx;
      }
      return -1;
    },
    [],
  );

  // ============================================================================
  // Sub-hex click handler
  // ============================================================================
  const handleSubTileClick = (slot: number, tileIdx: number) => {
    if (!bundle) return;
    const sub = bundle.subs[slot]!;
    const state = subStates[slot]!;
    if (state.solved || subSolved[slot]) return;

    if (state.selected.includes(tileIdx)) {
      setSubStates((prev) => {
        const next = [...prev];
        next[slot] = {
          ...state,
          selected: state.selected.filter((i) => i !== tileIdx),
        };
        return next;
      });
      return;
    }

    if (state.selected.length === 1) {
      const firstIdx = state.selected[0]!;
      const a = sub.numbers[firstIdx]!;
      const b = sub.numbers[tileIdx]!;
      const product = a * b;
      const productIdx = sub.numbers.findIndex(
        (n, i) => n === product && i !== firstIdx && i !== tileIdx,
      );

      if (productIdx !== -1) {
        // Locally-detected solve: show pair highlight, but DO NOT mark
        // subSolved or auto-advance until the server confirms correctness.
        setSubStates((prev) => {
          const next = [...prev];
          next[slot] = {
            selected: [firstIdx, tileIdx],
            productIndex: productIdx,
            solved: true,
          };
          return next;
        });
        submitSubAnswer.mutate(
          {
            sessionId: bundle.sessionId,
            data: { slotIndex: slot, a, b },
          },
          {
            onSuccess: (result) => {
              if (!result.correct) {
                // Server rejected — roll back the local solve.
                setSubStates((prev) => {
                  const next = [...prev];
                  next[slot] = newBoardState();
                  return next;
                });
                return;
              }
              confetti({
                particleCount: 90,
                spread: 60,
                origin: { y: 0.6 },
                colors: ["#f97316", "#ec4899", "#eab308"],
              });
              // Mark as solved + auto-advance after the celebration beat.
              setTimeout(() => {
                setSubSolved((prev) => {
                  const next = [...prev];
                  next[slot] = true;
                  const allDone = next.every((x) => x);
                  if (allDone) {
                    setFocusedSlot(-1);
                  } else {
                    const target = findNextUnsolvedClockwise(slot, next);
                    if (target !== -1) setFocusedSlot(target);
                  }
                  return next;
                });
              }, 900);
            },
            onError: () => {
              // Network/server failure — revert local solve so user can retry.
              setSubStates((prev) => {
                const next = [...prev];
                next[slot] = newBoardState();
                return next;
              });
            },
          },
        );
      } else {
        // Wrong.
        setSubStates((prev) => {
          const next = [...prev];
          next[slot] = {
            ...state,
            selected: [firstIdx, tileIdx],
            productIndex: null,
          };
          return next;
        });
        setTimeout(() => {
          setSubStates((prev) => {
            const next = [...prev];
            next[slot] = { ...next[slot]!, selected: [] };
            return next;
          });
        }, 250);
      }
    } else {
      setSubStates((prev) => {
        const next = [...prev];
        next[slot] = { ...state, selected: [tileIdx] };
        return next;
      });
    }
  };

  // ============================================================================
  // Regular-mode click handler — single board, no sub-puzzles. Mirrors the
  // sub-tile flow visually but submits via the meta-answer endpoint (since
  // the server pre-marks subSolved as all-true for regular sessions).
  // ============================================================================
  const handleRegularTileClick = (tileIdx: number) => {
    if (!bundle) return;
    const board = bundle.mega;
    const state = subStates[0]!;
    if (state.solved) return;

    if (state.selected.includes(tileIdx)) {
      setSubStates((prev) => {
        const next = [...prev];
        next[0] = {
          ...state,
          selected: state.selected.filter((i) => i !== tileIdx),
        };
        return next;
      });
      return;
    }

    if (state.selected.length === 1) {
      const firstIdx = state.selected[0]!;
      const a = board.numbers[firstIdx]!;
      const b = board.numbers[tileIdx]!;
      const product = a * b;
      const productIdx = board.numbers.findIndex(
        (n, i) => n === product && i !== firstIdx && i !== tileIdx,
      );

      if (productIdx !== -1) {
        setSubStates((prev) => {
          const next = [...prev];
          next[0] = {
            selected: [firstIdx, tileIdx],
            productIndex: productIdx,
            solved: true,
          };
          return next;
        });
        const colors = ["#f97316", "#ec4899", "#eab308", "#22c55e", "#3b82f6", "#a855f7"];
        confetti({
          particleCount: 220,
          spread: 100,
          startVelocity: 50,
          origin: { y: 0.6 },
          colors,
        });
        setTimeout(() => {
          submitAnswer.mutate(
            {
              sessionId: bundle.sessionId,
              data: { a, b, elapsedMs: performance.now() - startTime.current },
            },
            {
              onSuccess: (result) => {
                setBoardsSolved((prev) => prev + 1);
                setUnlockData(result);
                if (!isGuest) {
                  queryClient.invalidateQueries({
                    queryKey: getGetMyDashboardQueryKey(),
                  });
                  queryClient.invalidateQueries({
                    queryKey: getGetMyRecentUnlocksQueryKey(),
                  });
                  if (result.unlockedFrame) {
                    queryClient.invalidateQueries({
                      queryKey: getGetFlipbookQueryKey(
                        result.unlockedFrame.flipbookId,
                      ),
                    });
                  }
                }
              },
              onError: () => {
                // Roll back the local solve so the user can try again.
                setSubStates((prev) => {
                  const next = [...prev];
                  next[0] = newBoardState();
                  return next;
                });
              },
            },
          );
        }, 600);
      } else {
        setSubStates((prev) => {
          const next = [...prev];
          next[0] = {
            ...state,
            selected: [firstIdx, tileIdx],
            productIndex: null,
          };
          return next;
        });
        setTimeout(() => {
          setSubStates((prev) => {
            const next = [...prev];
            next[0] = { ...next[0]!, selected: [] };
            return next;
          });
        }, 250);
      }
    } else {
      setSubStates((prev) => {
        const next = [...prev];
        next[0] = { ...state, selected: [tileIdx] };
        return next;
      });
    }
  };

  // ============================================================================
  // Mega-board click handler
  // ============================================================================
  const handleMegaTileClick = (tileIdx: number) => {
    if (!bundle || !allSubsSolved) return;
    if (megaState.solved) return;

    if (megaState.selected.includes(tileIdx)) {
      setMegaState({
        ...megaState,
        selected: megaState.selected.filter((i) => i !== tileIdx),
      });
      return;
    }

    if (megaState.selected.length === 1) {
      const firstIdx = megaState.selected[0]!;
      const a = bundle.mega.numbers[firstIdx]!;
      const b = bundle.mega.numbers[tileIdx]!;
      const product = a * b;
      const productIdx = bundle.mega.numbers.findIndex(
        (n, i) => n === product && i !== firstIdx && i !== tileIdx,
      );

      if (productIdx !== -1) {
        setMegaState({
          selected: [firstIdx, tileIdx],
          productIndex: productIdx,
          solved: true,
        });
        const megaColors = [
          "#f97316",
          "#ec4899",
          "#eab308",
          "#22c55e",
          "#3b82f6",
          "#a855f7",
        ];
        confetti({
          particleCount: 400,
          spread: 140,
          startVelocity: 60,
          origin: { y: 0.6 },
          colors: megaColors,
        });
        confetti({
          particleCount: 200,
          spread: 80,
          angle: 60,
          origin: { x: 0, y: 0.7 },
          colors: megaColors,
        });
        confetti({
          particleCount: 200,
          spread: 80,
          angle: 120,
          origin: { x: 1, y: 0.7 },
          colors: megaColors,
        });

        setTimeout(() => {
          submitAnswer.mutate(
            {
              sessionId: bundle.sessionId,
              data: { a, b, elapsedMs: performance.now() - startTime.current },
            },
            {
              onSuccess: (result) => {
                setBoardsSolved((prev) => prev + 1);
                setUnlockData(result);
                if (!isGuest) {
                  queryClient.invalidateQueries({
                    queryKey: getGetMyDashboardQueryKey(),
                  });
                  queryClient.invalidateQueries({
                    queryKey: getGetMyRecentUnlocksQueryKey(),
                  });
                  if (result.unlockedFrame) {
                    queryClient.invalidateQueries({
                      queryKey: getGetFlipbookQueryKey(
                        result.unlockedFrame.flipbookId,
                      ),
                    });
                  }
                }
              },
            },
          );
        }, 900);
      } else {
        setMegaState({
          ...megaState,
          selected: [firstIdx, tileIdx],
          productIndex: null,
        });
        setTimeout(() => {
          setMegaState((prev) => ({ ...prev, selected: [] }));
        }, 250);
      }
    } else {
      setMegaState({ ...megaState, selected: [tileIdx] });
    }
  };

  // ============================================================================
  // Navigation
  // ============================================================================
  const navTo = (delta: 1 | -1) => {
    if (!bundle) return;
    if (focusedSlot === -1) {
      setFocusedSlot(delta === 1 ? 0 : 5);
      return;
    }
    setFocusedSlot((focusedSlot + delta + 6) % 6);
  };

  // ============================================================================
  // Render
  // ============================================================================
  if (!bundle && startSession.isPending) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
        <div className="font-fredoka text-2xl animate-pulse text-primary">
          Loading boards...
        </div>
      </div>
    );
  }

  // No active board: render the unified home (hero, mode picker cards,
  // sign-up nudge for guests, how-it-works). Picking a mode starts a
  // session inline — no navigation, no separate landing page.
  if (!bundle) {
    return <MarketingHome onPick={initSession} defaultMode={nextMode} />;
  }

  // ============================================================================
  // Regular-mode render: single hex, no sub-puzzles, no zoom navigation.
  // ============================================================================
  if (bundle.subs.length === 0) {
    return (
      <div className="min-h-[calc(100vh-4rem)] relative overflow-hidden">
        {/* HUD */}
        <div className="absolute top-4 right-4 z-30 bg-card shadow-sm rounded-full px-4 py-2 border text-sm font-medium text-muted-foreground">
          Boards solved:{" "}
          <span className="text-foreground font-bold">{boardsSolved}</span>
        </div>
        <div className="absolute top-4 left-4 z-30">
          <div className="bg-card shadow-sm rounded-full px-3 py-2 border text-xs font-bold font-fredoka text-foreground">
            {MODE_LABEL[currentMode]}
          </div>
        </div>

        <div className="text-center pt-6 px-4 relative z-20">
          <h1 className="font-fredoka text-2xl md:text-3xl font-bold text-foreground">
            Spot two tiles that multiply to make a third!
          </h1>
        </div>

        <div
          className="relative w-full mx-auto flex items-center justify-center"
          style={{ height: `${BOARD_PX + 160}px`, overflow: "hidden" }}
        >
          <div style={{ width: BOARD_PX, height: BOARD_PX }}>
            <BoardView
              board={bundle.mega}
              state={subStates[0]!}
              finished={subStates[0]!.solved}
              showTarget={false}
              onTileClick={handleRegularTileClick}
              interactive
              miniLabel="Board"
              showCenterMystery
            />
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 mt-4 pb-8 px-4 relative z-20">
          <Button
            variant="ghost"
            onClick={returnToModeSelect}
            disabled={subStates[0]!.solved || startSession.isPending}
            className="text-muted-foreground hover:text-foreground rounded-full px-6 text-xs"
          >
            Start a new board
          </Button>
        </div>

        <AnimatePresence>
          {unlockData && (
            <UnlockCelebration
              result={unlockData}
              onNext={initSession}
              basePath={basePath}
              mode={currentMode}
              isGuest={isGuest}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  const focusPos =
    focusedSlot === -1
      ? { x: 0, y: 0 }
      : {
          x: hexUnitPositions[focusedSlot]!.x * SATELLITE_RADIUS,
          y: hexUnitPositions[focusedSlot]!.y * SATELLITE_RADIUS,
        };

  const isMega = focusedSlot === -1;

  const stageTransform = isMega
    ? { x: 0, y: 0, scale: ZOOM_OUT_SCALE }
    : { x: -focusPos.x, y: -focusPos.y, scale: 1 };

  const focusedBoardLabel =
    focusedSlot === -1 ? "Mega Hex" : `Sub-Hex ${focusedSlot + 1} of 6`;

  return (
    <div className="min-h-[calc(100vh-4rem)] relative overflow-hidden">
      {/* HUD */}
      <div className="absolute top-4 right-4 z-30 bg-card shadow-sm rounded-full px-4 py-2 border text-sm font-medium text-muted-foreground">
        Boards solved:{" "}
        <span className="text-foreground font-bold">{boardsSolved}</span>
      </div>
      <div className="absolute top-4 left-4 z-30 flex flex-col items-start gap-2">
        <div className="bg-card shadow-sm rounded-full px-3 py-2 border text-xs font-bold font-fredoka text-foreground">
          {MODE_LABEL[currentMode]}
        </div>
        <div className="bg-card shadow-sm rounded-full px-3 py-2 border text-xs font-medium text-muted-foreground">
          {focusedBoardLabel}
        </div>
      </div>

      {/* Header copy */}
      <div className="text-center pt-6 px-4 relative z-20">
        <h1 className="font-fredoka text-2xl md:text-3xl font-bold text-foreground">
          {focusedSlot === -1
            ? allSubsSolved
              ? "Now spot two sub-hexes that multiply to a third!"
              : "Crack each sub-hex to reveal its number"
            : "Spot two tiles that multiply to make a third!"}
        </h1>
      </div>

      {/* Stage viewport */}
      <div
        className="relative w-full mx-auto"
        style={{
          height: `${BOARD_PX + 160}px`,
          maxWidth: "100%",
          overflow: "hidden",
        }}
      >
        <motion.div
          className={focusedSlot === -1 ? "stage-mega" : "stage-sub"}
          animate={stageTransform}
          transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 0,
            height: 0,
            transformOrigin: "center center",
          }}
        >
          {/* Six sub-hexes at hex satellite positions */}
          {bundle.subs.map((sub, slot) => {
            const pos = hexUnitPositions[slot]!;
            const isMegaProduct =
              isMega && megaState.solved && megaState.productIndex === slot;
            return (
              <BoardSlot
                key={`sub-${slot}`}
                x={isMegaProduct ? 0 : pos.x * SATELLITE_RADIUS}
                y={isMegaProduct ? 0 : pos.y * SATELLITE_RADIUS}
                isFocused={focusedSlot === slot}
                isMega={isMega}
              >
                <BoardView
                  board={sub}
                  state={subStates[slot]!}
                  finished={subSolved[slot] ?? false}
                  showTarget={false}
                  onTileClick={(idx) => handleSubTileClick(slot, idx)}
                  // Disable interaction when not focused so accidental clicks
                  // through CSS-positioned siblings don't register.
                  interactive={focusedSlot === slot}
                  miniLabel={`Sub-Hex ${slot + 1}`}
                  showCenterMystery
                  isMega={isMega}
                  onCenterClick={
                    isMega
                      ? allSubsSolved
                        ? () => handleMegaTileClick(slot)
                        : () => setFocusedSlot(slot)
                      : undefined
                  }
                  centerMegaState={
                    isMega && allSubsSolved
                      ? megaState.solved
                        ? megaState.selected.includes(slot)
                          ? "pair"
                          : megaState.productIndex === slot
                            ? "product"
                            : "unused"
                        : megaState.selected.includes(slot)
                          ? "selected"
                          : "idle"
                      : undefined
                  }
                />
              </BoardSlot>
            );
          })}
        </motion.div>
      </div>

      {/* Nav controls */}
      <div className="flex flex-col items-center gap-3 mt-4 pb-8 px-4 relative z-20">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navTo(-1)}
            className="rounded-full"
            aria-label="Previous sub-hex"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFocusedSlot(-1)}
            className="rounded-full"
            disabled={focusedSlot === -1}
            aria-label="Mega hex"
          >
            <Hexagon className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navTo(1)}
            className="rounded-full"
            aria-label="Next sub-hex"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <Button
          variant="ghost"
          onClick={returnToModeSelect}
          disabled={megaState.solved || startSession.isPending}
          className="text-muted-foreground hover:text-foreground rounded-full px-6 text-xs"
        >
          Start a new board
        </Button>
      </div>

      <AnimatePresence>
        {unlockData && (
          <UnlockCelebration
            result={unlockData}
            onNext={initSession}
            basePath={basePath}
            mode={currentMode}
            isGuest={isGuest}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// ModePicker — pill toggle for choosing the difficulty of the next game.
// Only rendered on the pre-game / "Start a new board" screen.
// ============================================================================
function ModePicker({
  selected,
  onChange,
}: {
  selected: GameMode;
  onChange: (mode: GameMode) => void;
}) {
  return (
    <div className="bg-card shadow-sm rounded-full border p-1 flex items-center gap-1">
      {(["practice", "regular", "expert"] as const).map((m) => {
        const isActive = selected === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            className={`px-3 py-1 rounded-full text-xs font-bold font-fredoka transition-colors ${
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            aria-pressed={isActive}
            aria-label={`${MODE_LABEL[m]} mode${isActive ? " (selected)" : ""}`}
          >
            {MODE_LABEL[m]}
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// BoardSlot — positions a board absolutely in the stage coordinate system.
// ============================================================================
function BoardSlot({
  x,
  y,
  isFocused,
  isMega,
  children,
}: {
  x: number;
  y: number;
  isFocused: boolean;
  isMega: boolean;
  children: React.ReactNode;
}) {
  const visible = isFocused || isMega;
  return (
    <motion.div
      animate={{
        opacity: visible ? 1 : 0,
        scale: visible ? 1 : 0.92,
        left: x - BOARD_PX / 2,
        top: y - BOARD_PX / 2,
      }}
      transition={{ duration: 0.5, ease: "easeInOut" }}
      style={{
        position: "absolute",
        width: BOARD_PX,
        height: BOARD_PX,
        pointerEvents: isFocused || isMega ? "auto" : "none",
      }}
    >
      {children}
    </motion.div>
  );
}

// ============================================================================
// BoardView — renders a single 6-tile hex board.
// ============================================================================
function BoardView({
  board,
  state,
  finished,
  onTileClick,
  interactive,
  showTarget,
  maskedTileIndices,
  miniLabel,
  tileScale,
  showCenterMystery,
  isMega,
  onCenterClick,
  centerMegaState,
}: {
  board: BoardData;
  state: BoardState;
  finished: boolean;
  onTileClick: (idx: number) => void;
  interactive: boolean;
  showTarget: boolean;
  maskedTileIndices?: number[];
  miniLabel: string;
  tileScale?: number;
  showCenterMystery?: boolean;
  isMega?: boolean;
  onCenterClick?: () => void;
  centerMegaState?: "idle" | "selected" | "pair" | "product" | "unused";
}) {
  const radiusPct = 38 * (tileScale ?? 1);

  return (
    <div
      className="relative w-full h-full"
      style={{ pointerEvents: interactive ? "auto" : "none" }}
    >
      {showTarget && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 bg-card border-2 border-primary text-primary font-fredoka font-bold text-xl rounded-full px-5 py-1 shadow-md whitespace-nowrap">
          Find: {board.target}
        </div>
      )}

      {showCenterMystery && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 2,
            pointerEvents: onCenterClick ? "auto" : "none",
          }}
        >
          <motion.div
            initial={false}
            animate={{
              scale: isMega ? 4.2 : state.solved || finished ? 1.18 : 1,
              opacity: centerMegaState === "unused" ? 0.25 : 1,
            }}
            transition={{ duration: 0.5 }}
            onClick={onCenterClick}
            style={{
              aspectRatio: "1 / 0.8660254",
              clipPath: HEX_CLIP,
              cursor: onCenterClick ? "pointer" : "default",
            }}
            className={`
              answer-tile
              block w-24 sm:w-28 shadow-lg
              flex items-center justify-center
              text-3xl sm:text-4xl font-black font-fredoka
              transition-colors duration-300
              ${
                centerMegaState
                  ? centerMegaState === "pair"
                    ? "bg-green-500 text-white shadow-green-500/50 ring-4 ring-green-300"
                    : centerMegaState === "selected"
                      ? "bg-green-500 text-white shadow-green-500/50 ring-4 ring-green-300"
                      : centerMegaState === "product"
                        ? "bg-amber-400 text-slate-900 shadow-amber-400/50"
                        : centerMegaState === "unused"
                          ? "bg-slate-500 text-slate-100"
                          : "bg-blue-500 text-white"
                  : isMega
                    ? finished
                      ? "bg-slate-500 text-slate-100"
                      : "bg-blue-500 text-white"
                    : state.solved || finished
                      ? "bg-green-500 text-white shadow-green-500/50"
                      : "bg-slate-700 text-slate-100"
              }
            `}
          >
            <span style={{ display: "inline-block" }}>
              {centerMegaState
                ? board.target
                : state.solved || finished
                  ? board.target
                  : "?"}
            </span>
          </motion.div>
        </div>
      )}

      {board.numbers.map((num, i) => {
        const solved = state.solved || finished;
        const isSelected = state.selected.includes(i);
        const isProduct = state.productIndex === i;
        const isPair = solved && isSelected;
        const isUnused = solved && !isPair;
        const isMasked = maskedTileIndices?.includes(i) ?? false;

        return (
          <motion.div
            key={`tile-${i}`}
            initial={false}
            animate={{
              scale: isMega ? 0 : 1,
              left:
                solved && isProduct
                  ? "50%"
                  : `calc(50% + ${hexUnitPositions[i]!.x * radiusPct}%)`,
              top:
                solved && isProduct
                  ? "50%"
                  : `calc(50% + ${hexUnitPositions[i]!.y * radiusPct}%)`,
              x: "-50%",
              y: "-50%",
            }}
            transition={{ type: "spring", stiffness: 180, damping: 20 }}
            style={{ position: "absolute", zIndex: 1 }}
          >
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{
                scale:
                  solved && isProduct
                    ? 0
                    : isSelected
                      ? 1.18
                      : isProduct
                        ? 1.1
                        : 1,
                opacity: solved && isProduct ? 0 : isUnused ? 0.2 : 1,
              }}
              transition={{ type: "spring" }}
              whileHover={
                interactive && !isMasked && !finished && !isSelected
                  ? { scale: 1.06 }
                  : {}
              }
              whileTap={
                interactive && !isMasked && !finished ? { scale: 0.94 } : {}
              }
              onClick={() => {
                if (!interactive || isMasked) return;
                onTileClick(i);
              }}
              disabled={!interactive || isMasked || finished}
              style={{
                aspectRatio: "1 / 0.8660254",
                clipPath: HEX_CLIP,
                willChange: "transform",
              }}
              className={`
                option-tile
                block w-24 sm:w-28 shadow-lg
                flex items-center justify-center
                text-3xl sm:text-4xl font-black font-fredoka
                transition-colors duration-200
                ${
                  isMasked
                    ? "bg-muted text-muted-foreground/60"
                    : isPair
                      ? "bg-green-500 text-white shadow-green-500/50"
                      : isUnused
                        ? "bg-white text-black opacity-20"
                        : isProduct
                          ? "bg-amber-400 text-amber-950 shadow-amber-400/60"
                          : isSelected
                            ? "bg-green-500 text-white ring-4 ring-white shadow-2xl drop-shadow-[0_0_18px_rgba(255,255,255,0.9)]"
                            : tileColors[i % tileColors.length]
                }
              `}
            >
              <span style={{ display: "inline-block" }}>
                {isMasked ? "?" : num}
              </span>
            </motion.button>
          </motion.div>
        );
      })}
    </div>
  );
}

// ============================================================================
// UnlockCelebration — unchanged from before
// ============================================================================
export function UnlockCelebration({
  result,
  onNext,
  basePath,
  mode,
  isGuest = false,
}: {
  result: any;
  onNext: () => void;
  basePath: string;
  mode: GameMode;
  isGuest?: boolean;
}) {
  useEffect(() => {
    confetti({
      particleCount: 100,
      spread: 100,
      origin: { y: 0.3 },
      zIndex: 1000,
    });
  }, [onNext]);

  const handlePrint = () => {
    document.body.classList.add("print-root");
    window.print();
    document.body.classList.remove("print-root");
  };

  const frame = result.unlockedFrame;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-y-0 right-0 z-50 flex items-center justify-end p-4 pointer-events-none"
    >
      <motion.div
        initial={{ x: 80, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 80, opacity: 0 }}
        transition={{ type: "spring", bounce: 0.4 }}
        className="w-full max-w-sm relative pointer-events-auto"
      >
        <Card className="border-4 border-primary shadow-2xl rounded-[2rem] overflow-hidden bg-card print-card">
          <div className="bg-primary p-6 text-center">
            <h2 className="text-4xl font-black font-fredoka text-primary-foreground">
              {frame
                ? "Card unlocked!"
                : isGuest
                  ? "Nice work!"
                  : mode === "practice"
                    ? "Nice work!"
                    : "Correct!"}
            </h2>
          </div>

          <CardContent className="p-8 flex flex-col items-center space-y-6">
            {frame ? (
              <>
                <div className="text-center space-y-1">
                  <div className="text-sm font-bold text-secondary tracking-widest uppercase">
                    {frame.flipbookName} #{frame.flipbookNumber}
                  </div>
                  <div className="text-2xl font-bold font-fredoka text-foreground">
                    {frame.position} / {frame.totalFrames}
                  </div>
                </div>

                <div className="w-full aspect-square rounded-2xl overflow-hidden bg-muted border-4 border-muted/50 flex items-center justify-center shadow-inner relative">
                  {frame.mediaType === "video" ? (
                    <video
                      src={getMediaUrl(frame.mediaUrl, basePath)}
                      controls
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <img
                      src={getMediaUrl(frame.mediaUrl, basePath)}
                      alt={frame.name}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              </>
            ) : isGuest ? (
              <div className="py-6 text-center space-y-4">
                <p className="text-lg font-medium text-foreground">
                  You're playing as a guest, so we can't save your unlocks
                  yet.
                </p>
                <p className="text-sm text-muted-foreground">
                  Create a free account and start collecting flipbook cards
                  every time you solve a board.
                </p>
                <div className="flex flex-col gap-2 pt-2 no-print">
                  <SignUpButton mode="modal">
                    <Button
                      size="lg"
                      className="w-full rounded-full font-fredoka font-bold"
                    >
                      Create account
                    </Button>
                  </SignUpButton>
                  <SignInButton mode="modal">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full rounded-full font-fredoka font-semibold"
                    >
                      Sign in
                    </Button>
                  </SignInButton>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                <p className="text-xl font-medium">
                  You already unlocked everything for this board!
                </p>
              </div>
            )}

            {result.flipbookComplete && frame && (
              <div className="w-full bg-accent/20 border-2 border-accent text-accent-foreground p-4 rounded-xl text-center no-print">
                <p className="font-bold text-lg font-fredoka">
                  You completed {frame.flipbookName}!
                </p>
                <Link
                  href={`/flipbooks/${frame.flipbookId}`}
                  className="text-sm font-medium underline mt-1 inline-block"
                >
                  View collection
                </Link>
              </div>
            )}

            <div className="flex flex-col w-full gap-3 pt-4 no-print">
              <Button
                onClick={onNext}
                size="lg"
                className="w-full h-14 text-lg rounded-full font-fredoka font-bold shadow-md bg-secondary text-secondary-foreground hover:bg-secondary/90"
              >
                Next board
              </Button>
              {frame && (
                <Button
                  onClick={handlePrint}
                  variant="outline"
                  size="lg"
                  className="w-full h-12 rounded-full font-fredoka font-semibold border-2 border-primary text-primary hover:bg-primary/10"
                >
                  Print this card
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
