import type { QueryKey, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from "@tanstack/react-query";
import type { AnswerResult, CreateFlipbookInput, CurrentFlipbook, Dashboard, DebugDeleteFlipbook200, DebugFlipbookUnlocks, DebugFlipbookUnlocksInput, FlipbookDetail, FlipbookSummary, GameSession, HealthStatus, RecentUnlock, RequestUploadUrlInput, SearchFlipbooksParams, SetCurrentFlipbookBody, StartGameSessionInput, SubAnswerResult, SubmitAnswerInput, SubmitSubAnswerInput, UploadUrlResponse } from "./api.schemas";
import { customFetch } from "../custom-fetch";
import type { ErrorType, BodyType } from "../custom-fetch";
type AwaitedInput<T> = PromiseLike<T> | T;
type Awaited<O> = O extends AwaitedInput<infer T> ? T : never;
type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1];
/**
 * @summary Health check
 */
export declare const getHealthCheckUrl: () => string;
export declare const healthCheck: (options?: RequestInit) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: QueryKey;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/**
 * @summary Health check
 */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Request a presigned upload URL
 */
export declare const getRequestUploadUrlUrl: () => string;
export declare const requestUploadUrl: (requestUploadUrlInput: RequestUploadUrlInput, options?: RequestInit) => Promise<UploadUrlResponse>;
export declare const getRequestUploadUrlMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof requestUploadUrl>>, TError, {
        data: BodyType<RequestUploadUrlInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof requestUploadUrl>>, TError, {
    data: BodyType<RequestUploadUrlInput>;
}, TContext>;
export type RequestUploadUrlMutationResult = NonNullable<Awaited<ReturnType<typeof requestUploadUrl>>>;
export type RequestUploadUrlMutationBody = BodyType<RequestUploadUrlInput>;
export type RequestUploadUrlMutationError = ErrorType<unknown>;
/**
 * @summary Request a presigned upload URL
 */
export declare const useRequestUploadUrl: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof requestUploadUrl>>, TError, {
        data: BodyType<RequestUploadUrlInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof requestUploadUrl>>, TError, {
    data: BodyType<RequestUploadUrlInput>;
}, TContext>;
/**
 * @summary Start a new math board (returns target and numbers to choose from)
 */
export declare const getStartGameSessionUrl: () => string;
export declare const startGameSession: (startGameSessionInput?: StartGameSessionInput, options?: RequestInit) => Promise<GameSession>;
export declare const getStartGameSessionMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof startGameSession>>, TError, {
        data: BodyType<StartGameSessionInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof startGameSession>>, TError, {
    data: BodyType<StartGameSessionInput>;
}, TContext>;
export type StartGameSessionMutationResult = NonNullable<Awaited<ReturnType<typeof startGameSession>>>;
export type StartGameSessionMutationBody = BodyType<StartGameSessionInput>;
export type StartGameSessionMutationError = ErrorType<unknown>;
/**
 * @summary Start a new math board (returns target and numbers to choose from)
 */
export declare const useStartGameSession: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof startGameSession>>, TError, {
        data: BodyType<StartGameSessionInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof startGameSession>>, TError, {
    data: BodyType<StartGameSessionInput>;
}, TContext>;
/**
 * @summary Submit a chosen pair of numbers for the meta board
 */
export declare const getSubmitAnswerUrl: (sessionId: string) => string;
export declare const submitAnswer: (sessionId: string, submitAnswerInput: SubmitAnswerInput, options?: RequestInit) => Promise<AnswerResult>;
export declare const getSubmitAnswerMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof submitAnswer>>, TError, {
        sessionId: string;
        data: BodyType<SubmitAnswerInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof submitAnswer>>, TError, {
    sessionId: string;
    data: BodyType<SubmitAnswerInput>;
}, TContext>;
export type SubmitAnswerMutationResult = NonNullable<Awaited<ReturnType<typeof submitAnswer>>>;
export type SubmitAnswerMutationBody = BodyType<SubmitAnswerInput>;
export type SubmitAnswerMutationError = ErrorType<unknown>;
/**
 * @summary Submit a chosen pair of numbers for the meta board
 */
export declare const useSubmitAnswer: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof submitAnswer>>, TError, {
        sessionId: string;
        data: BodyType<SubmitAnswerInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof submitAnswer>>, TError, {
    sessionId: string;
    data: BodyType<SubmitAnswerInput>;
}, TContext>;
/**
 * @summary Submit a chosen pair of numbers for one of the six sub-boards
 */
export declare const getSubmitSubAnswerUrl: (sessionId: string) => string;
export declare const submitSubAnswer: (sessionId: string, submitSubAnswerInput: SubmitSubAnswerInput, options?: RequestInit) => Promise<SubAnswerResult>;
export declare const getSubmitSubAnswerMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof submitSubAnswer>>, TError, {
        sessionId: string;
        data: BodyType<SubmitSubAnswerInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof submitSubAnswer>>, TError, {
    sessionId: string;
    data: BodyType<SubmitSubAnswerInput>;
}, TContext>;
export type SubmitSubAnswerMutationResult = NonNullable<Awaited<ReturnType<typeof submitSubAnswer>>>;
export type SubmitSubAnswerMutationBody = BodyType<SubmitSubAnswerInput>;
export type SubmitSubAnswerMutationError = ErrorType<unknown>;
/**
 * @summary Submit a chosen pair of numbers for one of the six sub-boards
 */
export declare const useSubmitSubAnswer: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof submitSubAnswer>>, TError, {
        sessionId: string;
        data: BodyType<SubmitSubAnswerInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof submitSubAnswer>>, TError, {
    sessionId: string;
    data: BodyType<SubmitSubAnswerInput>;
}, TContext>;
/**
 * @summary Search flipbooks by name or number
 */
export declare const getSearchFlipbooksUrl: (params?: SearchFlipbooksParams) => string;
export declare const searchFlipbooks: (params?: SearchFlipbooksParams, options?: RequestInit) => Promise<FlipbookSummary[]>;
export declare const getSearchFlipbooksQueryKey: (params?: SearchFlipbooksParams) => readonly ["/api/flipbooks", ...SearchFlipbooksParams[]];
export declare const getSearchFlipbooksQueryOptions: <TData = Awaited<ReturnType<typeof searchFlipbooks>>, TError = ErrorType<unknown>>(params?: SearchFlipbooksParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof searchFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof searchFlipbooks>>, TError, TData> & {
    queryKey: QueryKey;
};
export type SearchFlipbooksQueryResult = NonNullable<Awaited<ReturnType<typeof searchFlipbooks>>>;
export type SearchFlipbooksQueryError = ErrorType<unknown>;
/**
 * @summary Search flipbooks by name or number
 */
export declare function useSearchFlipbooks<TData = Awaited<ReturnType<typeof searchFlipbooks>>, TError = ErrorType<unknown>>(params?: SearchFlipbooksParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof searchFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Create a new flipbook with frames
 */
export declare const getCreateFlipbookUrl: () => string;
export declare const createFlipbook: (createFlipbookInput: CreateFlipbookInput, options?: RequestInit) => Promise<FlipbookSummary>;
export declare const getCreateFlipbookMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createFlipbook>>, TError, {
        data: BodyType<CreateFlipbookInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createFlipbook>>, TError, {
    data: BodyType<CreateFlipbookInput>;
}, TContext>;
export type CreateFlipbookMutationResult = NonNullable<Awaited<ReturnType<typeof createFlipbook>>>;
export type CreateFlipbookMutationBody = BodyType<CreateFlipbookInput>;
export type CreateFlipbookMutationError = ErrorType<unknown>;
/**
 * @summary Create a new flipbook with frames
 */
export declare const useCreateFlipbook: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createFlipbook>>, TError, {
        data: BodyType<CreateFlipbookInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof createFlipbook>>, TError, {
    data: BodyType<CreateFlipbookInput>;
}, TContext>;
/**
 * @summary Most-played / most-unlocked flipbooks
 */
export declare const getListPopularFlipbooksUrl: () => string;
export declare const listPopularFlipbooks: (options?: RequestInit) => Promise<FlipbookSummary[]>;
export declare const getListPopularFlipbooksQueryKey: () => readonly ["/api/flipbooks/popular"];
export declare const getListPopularFlipbooksQueryOptions: <TData = Awaited<ReturnType<typeof listPopularFlipbooks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listPopularFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listPopularFlipbooks>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListPopularFlipbooksQueryResult = NonNullable<Awaited<ReturnType<typeof listPopularFlipbooks>>>;
export type ListPopularFlipbooksQueryError = ErrorType<unknown>;
/**
 * @summary Most-played / most-unlocked flipbooks
 */
export declare function useListPopularFlipbooks<TData = Awaited<ReturnType<typeof listPopularFlipbooks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listPopularFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Flipbooks uploaded by the current user
 */
export declare const getListMyFlipbooksUrl: () => string;
export declare const listMyFlipbooks: (options?: RequestInit) => Promise<FlipbookSummary[]>;
export declare const getListMyFlipbooksQueryKey: () => readonly ["/api/flipbooks/mine"];
export declare const getListMyFlipbooksQueryOptions: <TData = Awaited<ReturnType<typeof listMyFlipbooks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listMyFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listMyFlipbooks>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListMyFlipbooksQueryResult = NonNullable<Awaited<ReturnType<typeof listMyFlipbooks>>>;
export type ListMyFlipbooksQueryError = ErrorType<unknown>;
/**
 * @summary Flipbooks uploaded by the current user
 */
export declare function useListMyFlipbooks<TData = Awaited<ReturnType<typeof listMyFlipbooks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listMyFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Flipbooks the current user has unlocked at least one frame in
 */
export declare const getListUnlockedFlipbooksUrl: () => string;
export declare const listUnlockedFlipbooks: (options?: RequestInit) => Promise<FlipbookSummary[]>;
export declare const getListUnlockedFlipbooksQueryKey: () => readonly ["/api/flipbooks/unlocked"];
export declare const getListUnlockedFlipbooksQueryOptions: <TData = Awaited<ReturnType<typeof listUnlockedFlipbooks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listUnlockedFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listUnlockedFlipbooks>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListUnlockedFlipbooksQueryResult = NonNullable<Awaited<ReturnType<typeof listUnlockedFlipbooks>>>;
export type ListUnlockedFlipbooksQueryError = ErrorType<unknown>;
/**
 * @summary Flipbooks the current user has unlocked at least one frame in
 */
export declare function useListUnlockedFlipbooks<TData = Awaited<ReturnType<typeof listUnlockedFlipbooks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listUnlockedFlipbooks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Get flipbook details with current user progress (frames hidden until unlocked)
 */
export declare const getGetFlipbookUrl: (flipbookId: string) => string;
export declare const getFlipbook: (flipbookId: string, options?: RequestInit) => Promise<FlipbookDetail>;
export declare const getGetFlipbookQueryKey: (flipbookId: string) => readonly [`/api/flipbooks/${string}`];
export declare const getGetFlipbookQueryOptions: <TData = Awaited<ReturnType<typeof getFlipbook>>, TError = ErrorType<unknown>>(flipbookId: string, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getFlipbook>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getFlipbook>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetFlipbookQueryResult = NonNullable<Awaited<ReturnType<typeof getFlipbook>>>;
export type GetFlipbookQueryError = ErrorType<unknown>;
/**
 * @summary Get flipbook details with current user progress (frames hidden until unlocked)
 */
export declare function useGetFlipbook<TData = Awaited<ReturnType<typeof getFlipbook>>, TError = ErrorType<unknown>>(flipbookId: string, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getFlipbook>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Get the user's currently active flipbook
 */
export declare const getGetMyCurrentFlipbookUrl: () => string;
export declare const getMyCurrentFlipbook: (options?: RequestInit) => Promise<CurrentFlipbook>;
export declare const getGetMyCurrentFlipbookQueryKey: () => readonly ["/api/me/current-flipbook"];
export declare const getGetMyCurrentFlipbookQueryOptions: <TData = Awaited<ReturnType<typeof getMyCurrentFlipbook>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMyCurrentFlipbook>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getMyCurrentFlipbook>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetMyCurrentFlipbookQueryResult = NonNullable<Awaited<ReturnType<typeof getMyCurrentFlipbook>>>;
export type GetMyCurrentFlipbookQueryError = ErrorType<unknown>;
/**
 * @summary Get the user's currently active flipbook
 */
export declare function useGetMyCurrentFlipbook<TData = Awaited<ReturnType<typeof getMyCurrentFlipbook>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMyCurrentFlipbook>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Switch the user's currently active flipbook
 */
export declare const getSetMyCurrentFlipbookUrl: () => string;
export declare const setMyCurrentFlipbook: (setCurrentFlipbookBody: SetCurrentFlipbookBody, options?: RequestInit) => Promise<CurrentFlipbook>;
export declare const getSetMyCurrentFlipbookMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof setMyCurrentFlipbook>>, TError, {
        data: BodyType<SetCurrentFlipbookBody>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof setMyCurrentFlipbook>>, TError, {
    data: BodyType<SetCurrentFlipbookBody>;
}, TContext>;
export type SetMyCurrentFlipbookMutationResult = NonNullable<Awaited<ReturnType<typeof setMyCurrentFlipbook>>>;
export type SetMyCurrentFlipbookMutationBody = BodyType<SetCurrentFlipbookBody>;
export type SetMyCurrentFlipbookMutationError = ErrorType<unknown>;
/**
 * @summary Switch the user's currently active flipbook
 */
export declare const useSetMyCurrentFlipbook: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof setMyCurrentFlipbook>>, TError, {
        data: BodyType<SetCurrentFlipbookBody>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof setMyCurrentFlipbook>>, TError, {
    data: BodyType<SetCurrentFlipbookBody>;
}, TContext>;
/**
 * @summary Dashboard stats for the current user
 */
export declare const getGetMyDashboardUrl: () => string;
export declare const getMyDashboard: (options?: RequestInit) => Promise<Dashboard>;
export declare const getGetMyDashboardQueryKey: () => readonly ["/api/me/dashboard"];
export declare const getGetMyDashboardQueryOptions: <TData = Awaited<ReturnType<typeof getMyDashboard>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMyDashboard>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getMyDashboard>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetMyDashboardQueryResult = NonNullable<Awaited<ReturnType<typeof getMyDashboard>>>;
export type GetMyDashboardQueryError = ErrorType<unknown>;
/**
 * @summary Dashboard stats for the current user
 */
export declare function useGetMyDashboard<TData = Awaited<ReturnType<typeof getMyDashboard>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMyDashboard>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary Recent frame unlocks for the current user
 */
export declare const getGetMyRecentUnlocksUrl: () => string;
export declare const getMyRecentUnlocks: (options?: RequestInit) => Promise<RecentUnlock[]>;
export declare const getGetMyRecentUnlocksQueryKey: () => readonly ["/api/me/recent-unlocks"];
export declare const getGetMyRecentUnlocksQueryOptions: <TData = Awaited<ReturnType<typeof getMyRecentUnlocks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMyRecentUnlocks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getMyRecentUnlocks>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetMyRecentUnlocksQueryResult = NonNullable<Awaited<ReturnType<typeof getMyRecentUnlocks>>>;
export type GetMyRecentUnlocksQueryError = ErrorType<unknown>;
/**
 * @summary Recent frame unlocks for the current user
 */
export declare function useGetMyRecentUnlocks<TData = Awaited<ReturnType<typeof getMyRecentUnlocks>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMyRecentUnlocks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary (Dev only) Get all frames in a flipbook with their unlock state
 */
export declare const getDebugGetFlipbookUnlocksUrl: (flipbookId: string) => string;
export declare const debugGetFlipbookUnlocks: (flipbookId: string, options?: RequestInit) => Promise<DebugFlipbookUnlocks>;
export declare const getDebugGetFlipbookUnlocksQueryKey: (flipbookId: string) => readonly [`/api/debug/flipbook-unlocks/${string}`];
export declare const getDebugGetFlipbookUnlocksQueryOptions: <TData = Awaited<ReturnType<typeof debugGetFlipbookUnlocks>>, TError = ErrorType<void>>(flipbookId: string, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof debugGetFlipbookUnlocks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof debugGetFlipbookUnlocks>>, TError, TData> & {
    queryKey: QueryKey;
};
export type DebugGetFlipbookUnlocksQueryResult = NonNullable<Awaited<ReturnType<typeof debugGetFlipbookUnlocks>>>;
export type DebugGetFlipbookUnlocksQueryError = ErrorType<void>;
/**
 * @summary (Dev only) Get all frames in a flipbook with their unlock state
 */
export declare function useDebugGetFlipbookUnlocks<TData = Awaited<ReturnType<typeof debugGetFlipbookUnlocks>>, TError = ErrorType<void>>(flipbookId: string, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof debugGetFlipbookUnlocks>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
/**
 * @summary (Dev only) Replace which frames in a flipbook are unlocked for the current user
 */
export declare const getDebugSetFlipbookUnlocksUrl: (flipbookId: string) => string;
export declare const debugSetFlipbookUnlocks: (flipbookId: string, debugFlipbookUnlocksInput: DebugFlipbookUnlocksInput, options?: RequestInit) => Promise<DebugFlipbookUnlocks>;
export declare const getDebugSetFlipbookUnlocksMutationOptions: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof debugSetFlipbookUnlocks>>, TError, {
        flipbookId: string;
        data: BodyType<DebugFlipbookUnlocksInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof debugSetFlipbookUnlocks>>, TError, {
    flipbookId: string;
    data: BodyType<DebugFlipbookUnlocksInput>;
}, TContext>;
export type DebugSetFlipbookUnlocksMutationResult = NonNullable<Awaited<ReturnType<typeof debugSetFlipbookUnlocks>>>;
export type DebugSetFlipbookUnlocksMutationBody = BodyType<DebugFlipbookUnlocksInput>;
export type DebugSetFlipbookUnlocksMutationError = ErrorType<void>;
/**
 * @summary (Dev only) Replace which frames in a flipbook are unlocked for the current user
 */
export declare const useDebugSetFlipbookUnlocks: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof debugSetFlipbookUnlocks>>, TError, {
        flipbookId: string;
        data: BodyType<DebugFlipbookUnlocksInput>;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof debugSetFlipbookUnlocks>>, TError, {
    flipbookId: string;
    data: BodyType<DebugFlipbookUnlocksInput>;
}, TContext>;
/**
 * @summary (Dev only) Permanently delete a flipbook, its frames, and all unlocks
 */
export declare const getDebugDeleteFlipbookUrl: (flipbookId: string) => string;
export declare const debugDeleteFlipbook: (flipbookId: string, options?: RequestInit) => Promise<DebugDeleteFlipbook200>;
export declare const getDebugDeleteFlipbookMutationOptions: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof debugDeleteFlipbook>>, TError, {
        flipbookId: string;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof debugDeleteFlipbook>>, TError, {
    flipbookId: string;
}, TContext>;
export type DebugDeleteFlipbookMutationResult = NonNullable<Awaited<ReturnType<typeof debugDeleteFlipbook>>>;
export type DebugDeleteFlipbookMutationError = ErrorType<void>;
/**
 * @summary (Dev only) Permanently delete a flipbook, its frames, and all unlocks
 */
export declare const useDebugDeleteFlipbook: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof debugDeleteFlipbook>>, TError, {
        flipbookId: string;
    }, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof debugDeleteFlipbook>>, TError, {
    flipbookId: string;
}, TContext>;
export {};
//# sourceMappingURL=api.d.ts.map