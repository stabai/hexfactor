# Hexfactor

A playful Kakooma-style multiplication math game. Players find two numbers in a 3x3 grid that multiply to a target. Each correct answer unlocks a random frame in a community "flipbook" (collectible animation card series). Completed flipbooks can be played as a slideshow or printed as cards.

## Architecture

pnpm monorepo with the following artifacts:
- `artifacts/hexfactor` — React + Vite frontend (Clerk auth, wouter, framer-motion, recharts, canvas-confetti).
- `artifacts/api-server` — Express API server. Mounts Clerk middleware, object storage routes, and the game/flipbook/me routes.
- `lib/db` — Drizzle ORM schema and client. Tables: `flipbooks`, `flipbook_frames`, `game_sessions`, `frame_unlocks`.
- `lib/api-spec` — OpenAPI spec; codegen produces `lib/api-zod` and `lib/api-client-react`.
- `lib/hexfactor-game` — Pure board generator + predicate logic shared between the api-server (authoritative play for signed-in users) and the hexfactor frontend (offline guest play). 79 vitest property tests live here.

## Guest mode
- Home and Play are a single page: both `/` and `/play` route to `Play`. When no board is active it renders `MarketingHome` (hero → mode picker → save-progress nudge for guests → How-it-works); picking a mode starts a board inline with no navigation. `Landing.tsx` was removed.
- Mode-card clicks call `initSession(mode)`. If Clerk hasn't finished loading yet, the click is queued in `pendingMode` and a `useEffect` drains it once `engine.isReady`. The legacy `?mode=` deep link is also routed through this queue (only seeded when the queue is empty), so an explicit user click always wins. `initSession`'s ready path clears `pendingMode` to prevent stale fires.
- The save-progress card and the guest-friendly subtitle in `MarketingHome` are gated on `useUser()` (`!isLoaded || !isSignedIn`) rather than Clerk's `<Show>`, so they're visible from first paint and only hide once Clerk confirms the user is signed in.
- Signed-out players use the local guest engine in `artifacts/hexfactor/src/lib/{guestGame.ts,useGameEngine.ts}`: boards are generated with `@workspace/hexfactor-game`, answers are validated locally by multiplication, and a boards-solved counter is persisted to `localStorage` under `hexfactor:guest:boardsSolved`. No `/api/game/*` calls happen while signed out.
- Signed-in players continue to hit the server engine, which records sessions and unlocks flipbook frames. The Play page picks the right engine via `useGameEngine()` based on Clerk's `useUser()`. A `sessionIsGuest` pin on each bundle drops the board if Clerk auth flips mid-session, since the session id only belongs to one backend.
- Guest celebrations omit the flipbook reward and instead show a "Save your unlocks" CTA with Sign-up / Sign-in buttons.

## Game logic
- Shared board generator in `lib/hexfactor-game/src/index.ts` uses a product-derived design: a strategy is `(answerSlot, answerPair)` where the answer tile equals `tiles[i] × tiles[j]` exactly, and every other tile is a ±20% jitter of some earlier-pair product. Slot weights C/D/E/F = 10/30/30/30%. Predicates: distinct in [2,132], exactly one triple, ≥2 small tiles, ≥2 near-misses, max consecutive sorted-tile growth ratio ≤ 2.5. Vitest property tests in `game.test.ts`.
- Three game modes (selectable from a pill toggle on the play screen):
  - **practice** — single hex, every tile ≤ 12. No card-unlock reward; pure times-table drill for kids.
  - **regular** — recursive bundle (1 meta + 6 sub-hexes), but the meta target is constrained to `N ∈ {48, 60, 72, 80, 96, 120}` with answer pair from `{6, 8, 10, 12}`, and every sub-hex's answer pair stays in `[2, 12]`. Filler tile values still go up to 132 so growth-bounded predicates have room.
  - **expert** — full recursive bundle, no meta-target constraint, tiles ≤ 132.
- `POST /api/game/start` creates a session row with the target/numbers/correctA/correctB.
- `POST /api/game/sessions/:sessionId/answer` validates the chosen pair against the stored correct pair (not just the product), records `durationMs`, and unlocks one random locked frame from a random flipbook the user hasn't fully unlocked yet.

## Flipbook unlocks
- Frames are hidden in API responses until unlocked per-user (`GET /api/flipbooks/:id` masks `name`, `mediaUrl`, `mediaType` for locked frames).
- A "flipbook complete" flag lets the UI offer the slideshow player.

## Auth
- Clerk-managed via `@clerk/express` on the server and `@clerk/react` on the client. Clerk proxy is mounted at the configured path before the body parsers.
- CORS is allowlist-driven via `ALLOWED_ORIGINS` env var (same-origin only by default).

## Storage
- Object storage backed by GCS via the standard Replit object-storage bucket. Frames can either reference an external URL or an uploaded media path under `/objects/...` rendered via `/api/storage/...`.

## Notable implementation notes
- pnpm overrides pin `react` and `react-dom` to `19.1.0` to satisfy Clerk's peer-dep requirement.
- Brand palette: tangerine + hot pink + sunny yellow on warm cream with deep plum text. Fonts: Fredoka (display) + Nunito (body).
- Print-only CSS in `index.css` makes individual frame cards (and the full collected set) printable.
