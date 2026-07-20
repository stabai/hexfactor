import { useMemo, useRef } from "react";
import { useUser } from "@clerk/react";
import {
  useStartGameSession,
  useSubmitAnswer,
  useSubmitSubAnswer,
} from "@workspace/api-client-react";
import type { GameMode } from "@workspace/hexfactor-game";
import {
  checkGuestMetaAnswer,
  checkGuestSubAnswer,
  createGuestSession,
  type GuestSession,
} from "./guestGame";

/**
 * Shape returned by `POST /game/start`. The play UI consumes both the
 * server-backed and guest paths through this exact same shape.
 */
export interface SessionResponse {
  sessionId: string;
  mode: GameMode;
  meta: { target: number; numbers: number[] };
  subs: { target: number; numbers: number[] }[];
}

export interface SubAnswerResponse {
  correct: boolean;
  slotIndex: number;
  allSubsSolved: boolean;
}

export interface MetaAnswerResponse {
  correct: boolean;
  /**
   * `null` in guest mode (no server-side unlocks); the server can also
   * return `undefined` when nothing was unlocked. The Play UI handles all
   * three cases the same way (no celebration card to show).
   */
  unlockedFrame?: {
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
  } | null;
  flipbookComplete: boolean;
}

interface MutationCallbacks<T> {
  onSuccess?: (data: T) => void;
  onError?: (err: unknown) => void;
}

interface StartArgs {
  data: { mode: GameMode };
}
interface SubAnswerArgs {
  sessionId: string;
  data: { slotIndex: number; a: number; b: number };
}
interface MetaAnswerArgs {
  sessionId: string;
  data: { a: number; b: number; elapsedMs: number };
}

export interface StartMutation {
  isPending: boolean;
  mutate(args: StartArgs, opts?: MutationCallbacks<SessionResponse>): void;
}
export interface SubAnswerMutation {
  isPending: boolean;
  mutate(args: SubAnswerArgs, opts?: MutationCallbacks<SubAnswerResponse>): void;
}
export interface MetaAnswerMutation {
  isPending: boolean;
  mutate(args: MetaAnswerArgs, opts?: MutationCallbacks<MetaAnswerResponse>): void;
}

export interface GameEngine {
  startSession: StartMutation;
  submitSubAnswer: SubAnswerMutation;
  submitAnswer: MetaAnswerMutation;
  /** True when the engine runs entirely client-side (no auth, no API). */
  isGuest: boolean;
  /** Clerk hasn't finished bootstrapping yet — defer rendering until true. */
  isReady: boolean;
}

/**
 * Selects the right game engine based on auth state:
 * - Signed-in: real React Query hooks talking to the API server.
 * - Signed-out (guest): a synchronous, in-memory engine backed by the
 *   shared @workspace/hexfactor-game lib and localStorage.
 *
 * Both implementations expose identical mutation-shaped interfaces so the
 * Play page can swap one for the other without further branching.
 */
export function useGameEngine(): GameEngine {
  const { isLoaded, isSignedIn } = useUser();

  // Always invoke the API hooks (they don't fire any network requests on
  // their own — only when `.mutate(...)` is called) so React's hook order
  // remains stable across guest/auth transitions.
  const apiStart = useStartGameSession();
  const apiSubmitSub = useSubmitSubAnswer();
  const apiSubmit = useSubmitAnswer();

  // Local guest state — held in a ref so successive mutations validate
  // against the latest session without forcing re-renders here. The Play
  // page owns its own bundle/visual state separately.
  const guestSessionRef = useRef<GuestSession | null>(null);

  return useMemo<GameEngine>(() => {
    const isReady = isLoaded;
    const isGuest = isLoaded && !isSignedIn;

    if (!isGuest) {
      // Signed-in (or not-yet-loaded): pass the real mutations through.
      // We deliberately keep the same object identity per render-source so
      // dependent hooks in Play.tsx don't see false changes.
      return {
        isGuest: false,
        isReady,
        startSession: {
          isPending: apiStart.isPending,
          mutate: (args, opts) => apiStart.mutate(args, opts),
        },
        submitSubAnswer: {
          isPending: apiSubmitSub.isPending,
          mutate: (args, opts) => apiSubmitSub.mutate(args, opts),
        },
        submitAnswer: {
          isPending: apiSubmit.isPending,
          mutate: (args, opts) => apiSubmit.mutate(args, opts),
        },
      };
    }

    // Guest engine: synchronous, but we keep the mutation-style callback
    // shape so Play.tsx code is identical across both paths.
    return {
      isGuest: true,
      isReady,
      startSession: {
        isPending: false,
        mutate: ({ data }, opts) => {
          try {
            const session = createGuestSession(data.mode);
            guestSessionRef.current = session;
            opts?.onSuccess?.({
              sessionId: session.sessionId,
              mode: session.mode,
              meta: {
                target: session.meta.target,
                numbers: session.meta.numbers,
              },
              subs: session.subs.map((s) => ({
                target: s.target,
                numbers: s.numbers,
              })),
            });
          } catch (err) {
            opts?.onError?.(err);
          }
        },
      },
      submitSubAnswer: {
        isPending: false,
        mutate: ({ data }, opts) => {
          const session = guestSessionRef.current;
          if (!session) {
            opts?.onError?.(new Error("No active guest session"));
            return;
          }
          const result = checkGuestSubAnswer(
            session,
            data.slotIndex,
            data.a,
            data.b,
          );
          // Persist solved flag locally so subsequent submits see the
          // updated subSolved array (matches the server's behavior).
          if (result.correct) {
            session.subSolved[data.slotIndex] = true;
          }
          opts?.onSuccess?.(result);
        },
      },
      submitAnswer: {
        isPending: false,
        mutate: ({ data }, opts) => {
          const session = guestSessionRef.current;
          if (!session) {
            opts?.onError?.(new Error("No active guest session"));
            return;
          }
          const result = checkGuestMetaAnswer(session, data.a, data.b);
          opts?.onSuccess?.({
            correct: result.correct,
            unlockedFrame: null,
            flipbookComplete: false,
          });
        },
      },
    };
  }, [
    isLoaded,
    isSignedIn,
    apiStart.isPending,
    apiSubmitSub.isPending,
    apiSubmit.isPending,
    // mutate functions are stable refs from react-query; safe to omit
  ]);
}
