# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

This is an npm-workspaces monorepo with three packages: `packages/shared`, `packages/server`, `packages/client`. Run all commands from the repo root unless noted.

- `npm install` — install all workspace dependencies.
- `npm run dev` — build `shared` once, then run the server (`tsx watch`) and client (`vite`) concurrently. Server on `:3001`, client on `:5173`.
- `npm run build` — build `shared`, then `server`, then `client`, in that order (order matters — see Architecture).
- `npm run typecheck` — typecheck all three packages.
- `npm run clean` — kill whatever's listening on the dev ports (`:3001` server, `:5173` client; override via `PORT`/`CLIENT_PORT`). Use when a stale `npm run dev` from a previous session is still holding the ports.
- Single-package equivalents: `npm run <script> --workspace=packages/<name>` (e.g. `npm run build --workspace=packages/shared`).
- Server only: `npm run dev --workspace=packages/server` (watch mode) / `npm run start --workspace=packages/server` (run built `dist/index.js`).
- Client only: `npm run dev --workspace=packages/client`.

- `npm test` — build `shared` once, then run the full test suite (`vitest run`) across all packages.
- `npm run test:watch` — same, but in watch mode.

Tests live alongside source as `*.test.ts` (e.g. `packages/server/src/engine/skills.test.ts`) and run under `vitest`, configured at the repo root in `vitest.config.ts` (glob `packages/*/src/**/*.test.ts`, single Node environment for all packages). There is no lint/formatter config in this repo currently — don't invent an `npm run lint` command.

`packages/server`'s production build (`npm run build --workspace=packages/server`) compiles via `tsconfig.build.json`, which extends `tsconfig.json` but excludes `*.test.ts` so tests never ship in `dist`. `npm run typecheck` still uses plain `tsconfig.json` (no exclude), so it continues to typecheck test files too. Keep this split if you touch either config.

Server tests that touch persistence (e.g. `session/auth.test.ts`) run against an isolated `:memory:` SQLite database, not the real dev DB — see the `DB_PATH` override in `persistence/db.ts` and `test.env` in `vitest.config.ts`. Engine tests reach for two other seams the codebase is already built around: the `OutputChannel` interface (fake it with `vi.fn()` methods to assert on command output without any socket) and `Math.random` (mock it with `vi.spyOn` to force specific `skillCheck`/attribute-roll outcomes deterministically). See `engine/commands/movement.test.ts` and `engine/skills.test.ts` for the patterns.

**`shared` is not watched.** If you edit `packages/shared/src/*`, rebuild it manually (`npm run build --workspace=packages/shared`) — `server` and `client` both import the compiled `dist` output, not the source, and `npm run dev` only builds `shared` once at startup.

Server env vars: `PORT` (default `3001`), `CLIENT_ORIGIN` (default `http://localhost:5173`, used for Socket.IO CORS), `ADMIN_USERNAME`/`ADMIN_PASSWORD` (default `admin`/`changeme123` — seed credentials for the default admin account, see below). Client env var: `VITE_SERVER_URL` (default `http://localhost:3001`).

Server env vars can also be set via a gitignored `.env` file at the repo root (loaded with Node's built-in `process.loadEnvFile`, resolved relative to `index.ts` so it's found regardless of cwd — no `dotenv` dependency). Explicit environment variables still take precedence over `.env`.

## Architecture

Real-time multiplayer text-adventure: Express + Socket.IO server, vanilla-TS/Vite terminal client, SQLite persistence. No framework on either side — the client is hand-rolled DOM manipulation.

**`packages/shared`** is the source of truth for the client/server contract and is imported by both other packages (via its built `dist`, per Node10 module resolution — there are no TS project references tying the packages together).
- `protocol.ts` — Socket.IO event signatures (`ClientToServerEvents`, `ServerToClientEvents`) and the payload shapes sent over the wire (`StatePayload`, `SheetPayload`, `LoginPayload`/`LoginResult`).
- `game-types.ts` — domain types (`CharacterSheet`, `RoomDefinition`, `ItemDefinition`, attribute/skill/direction enums).

**`packages/server`** — `src/index.ts` wires everything up: constructs the single in-process `World`, registers Socket.IO handlers, exposes `GET /health`, and runs a 60s autosave interval over all connected players' character sheets.
- `engine/world.ts` — `World` holds all live game state in memory: static room/item definitions (loaded once from `rooms.ts`/`items.ts`), connected players (`Map<username, PlayerSession>`), current item-per-room placement, and global puzzle-solved state (`unlockedExits`, `foundHiddenItems`). It also builds the `StatePayload`/`SheetPayload` snapshots sent to clients. There is exactly one `World` instance for the whole server process — nothing is sharded or persisted beyond character sheets.
- `engine/commands/` — verb-dispatch command layer. `index.ts` maps verb strings (with aliases like `l`/`look`, `i`/`inventory`) to handler functions; movement direction words (`north`/`n`/`go north`) are resolved specially before the verb table. Every handler receives a `CommandContext { world, username, args, channel }` and talks to players **only** through the `OutputChannel` interface (`engine/channel.ts`) — handlers never touch Socket.IO directly, which keeps the game engine transport-agnostic. The concrete `OutputChannel` (wrapping `io`) lives in `session/connection.ts`. Add new verbs by adding a handler file here and registering it in `VERB_HANDLERS`. Handlers are grouped by theme, one file per group: `movement.ts`, `look.ts`, `item-actions.ts` (take/drop), `search.ts` (room search + sizing up another player), `say.ts` (magic words), `combat.ts` (attack/heal), `theft.ts` (steal/plant), `meta.ts` (inventory/sheet/who/help), `admin.ts` (kick/promote/reset, gated by `requireAdmin`). `targeting.ts` holds `resolveRoommate`, the shared "resolve a typed name to a connected username in this room" helper used by `search`/`combat`/`theft`.
- `engine/rooms.ts`, `engine/items.ts` — static world content: the room graph (`exits`) and item catalog. This is where new rooms/items get added. Items can carry a `value` (gates what shows up in `search <player>`) and an optional `onPickupEffect` (a temporary attribute buff/curse applied via `statusEffects.ts` the moment the item is picked up).
- `engine/puzzles.ts` — static puzzle content, all keyed by `roomId` or `` `${roomId}:${direction}` ``: `EXIT_GATES` (attribute+skill check to pass an exit), `LOCKED_EXITS` (item-gated exits, unlocked globally once opened by anyone; carries `lockedRoomNote`/`openRoomNote` appended to the room description so lock state is visible without attempting the exit), `SEARCHABLE_ROOMS` (hidden items revealed by `search`, found globally once), `MAGIC_WORD_EFFECTS` (`say <word>` teleports, optionally gated by a check). This is where new puzzles/secrets get added.
- `engine/skills.ts` — the shared skill-check primitive (`skillCheck`: d100 roll-under against `attribute*10 + skill`, `checkThreshold` exposes the same threshold for callers needing a graded outcome) and learn-by-doing skill improvement (`maybeImproveSkill`), used by movement, search, combat, theft, and say whenever a check gates something.
- `engine/character.ts` — `createCharacterSheet` rolls a new character's attributes from a fixed, balanced point pool spread randomly across all nine attributes (each capped to `[3, 8]`): every new character gets the same overall total, just distributed differently, so no one can luck into a stronger (or weaker) character than anyone else. `fillMissingStats` separately backfills any attribute/skill added to the game after a save was created (used both here and by `persistence/db.ts` on load), rolling missing attributes independently — that path intentionally isn't balanced against the rest of an existing sheet.
- `engine/statusEffects.ts` — temporary attribute modifiers (buffs/curses) layered on top of a character's rolled base attributes without mutating them. `effectiveAttribute`/`effectiveAttributes` (base + active modifiers, clamped to a minimum of 1) are what command handlers and `World.buildSheetFor` actually read — reach for these, not `sheet.attributes` directly, wherever a check should account for temporary effects.
- `session/auth.ts` — `authenticate()` combines login and registration: an unknown username is auto-registered (bcrypt-hashed password, fresh character sheet) on first login rather than going through a separate signup flow.
- `session/connection.ts` — Socket.IO glue: binds a socket to a username for the connection's lifetime, builds the `OutputChannel`, and wires the `login`/`command`/`disconnect` events. Commands are dispatched inside a try/catch so a handler bug doesn't crash the socket.
- `persistence/db.ts` — SQLite via the built-in `node:sqlite` module (no ORM). Single `accounts` table; character sheet fields (`attributes`, `skills`, `inventory`, `health`, `max_health`, `status_effects`) are stored as JSON/plain text columns. DB file lives at `packages/server/data/adventure.sqlite` (gitignored, created on startup), overridable via `DB_PATH` (the test suite points this at `:memory:`). Columns added after the table's initial creation are backfilled on existing databases via `ALTER TABLE ... ADD COLUMN` migrations run at startup — follow that pattern if you add another one.

**`packages/client`** — no framework; `main.ts` wires DOM forms directly to `ws-client.ts` (a thin `socket.io-client` wrapper) and two view modules: `ui/terminal.ts` (append-only scrollback log) and `ui/sidebar.ts` (room/attributes/skills/inventory panel). The client holds no independent game state — everything shown is derived from the server-pushed `state`/`sheet`/`output`/`event` payloads.

## Design notes worth preserving

- Puzzle-solved state (`unlockedExits`, `foundHiddenItems`) is intentionally **global**, not per-character — once one player unlocks a door or finds a hidden item, it stays that way for everyone. Keep this in mind when touching `puzzles.ts` or `World`.
- The engine/transport split via `OutputChannel` is deliberate — avoid reaching for `io`/`socket` inside `engine/`.
- Character attributes are rolled from a fixed, balanced point pool (see `engine/character.ts` above) rather than independently per attribute, specifically so no new character starts with an unfair overall advantage. Preserve that property if you touch the roll — don't revert to independent per-attribute rolling.
- **`shared` is CommonJS, and `client`'s Vite dev server/build only apply CJS→ESM conversion to `node_modules` dependencies — not to workspace-linked packages resolved by real filesystem path.** Type-only imports from `shared` are invisible to this (erased at compile time, no runtime import ever happens), but the moment `client` imports an actual runtime value (a function/const — e.g. `attributeBand`, `formatStackLabel`), you'll get `SyntaxError: ... does not provide an export named '...'` in dev or a Rollup "is not exported by" error in the production build. This is already worked around in `packages/client/vite.config.ts` (`optimizeDeps.include` + `build.commonjsOptions.include` both listing `@adventure/shared`) — if you add another *value* export to `shared` for `client` to consume, that config should already cover it, but if you hit this error again, that's the file to check first.

## Testing expectations

New features, bug fixes, and behavior changes should come with new or updated tests in the same change, not as a follow-up — extend an existing `*.test.ts` file or add a new one next to the code it covers. New rooms/puzzles/commands are the exception: they're data/config changes covered by the existing generic tests (e.g. `engine/commands/movement.test.ts` already exercises locked exits and skill-gated exits generically), so they don't need a dedicated test per room unless they add new *logic*, not just new content.

Reuse the seams already established rather than inventing new test infrastructure:
- Pure logic (parsing, rolls, checks) — plain unit tests, mock `Math.random` via `vi.spyOn` for deterministic outcomes (see `engine/skills.test.ts`).
- Command handlers — drive them through `dispatchCommand` with a real `World` and a fake `OutputChannel` (`vi.fn()` per method); never touch Socket.IO in a test (see `engine/commands/movement.test.ts`).
- Anything touching persistence — relies on the `DB_PATH=:memory:` isolation already wired up in `vitest.config.ts`; don't point tests at the real dev DB (see `session/auth.test.ts`).

Run `npm test` before treating a change as complete, and keep it passing — a red suite blocks the change, not the test.

## Security requirements

These are non-negotiable properties of this codebase. Preserve them in every change, and treat a regression against any of them as a bug to fix immediately, not a style nit:

- **Credentials never travel in a URL, query string, or GET request.** Login and password changes go over Socket.IO event payloads (`ws-client.ts` → `login`/`changePassword` emits), not HTTP. Any `<form>` that collects a password must have an explicit `method="post"` (defense-in-depth against a pre-JS/race-condition fallback submit — see `packages/client/index.html`) and must never gain an `action` pointing at a real GET endpoint. Don't add a REST login/password endpoint that takes credentials as query params.
- **Passwords are always bcrypt-hashed at rest** (`session/auth.ts`, cost factor 10) — never store, log, or transmit them in plaintext beyond the single in-memory comparison. Never `console.log`/`console.error` a raw password, even in error paths (the existing admin-password startup warning intentionally logs the *default* seed password, not a user-supplied one — don't extend that pattern to real user credentials).
- **SQL is always parameterized** (`persistence/db.ts` uses `?` placeholders throughout) — never build a query with string interpolation of user input.
- **User-supplied text is rendered via `textContent`, never `innerHTML`/`insertAdjacentHTML`** (`ui/terminal.ts`, `ui/sidebar.ts`). Room descriptions, chat/say text, usernames, and item names are all attacker-influenceable in a multiplayer game — any new UI code that renders them must stay on the `textContent` seam to avoid stored XSS.
- **The engine/transport split stays intact**: command handlers only talk through `OutputChannel`, never `io`/`socket` directly. This also keeps auth/session logic out of reach of arbitrary command input.
- **Socket.IO CORS stays pinned to `CLIENT_ORIGIN`** (`index.ts`) — don't widen it to `*` or reflect the request origin.
- **Admin gating (`requireAdmin` in `engine/commands/admin.ts`) must wrap every admin verb** — check this whenever adding a new admin command.
- Known gap, not yet addressed: there's no rate-limiting/lockout on login attempts (`session/auth.ts`), so brute-forcing a weak password isn't currently throttled. Flag this if working nearby; don't silently let new auth-adjacent code assume it exists.

When in doubt about whether something is a security-sensitive change, err toward asking the user or calling it out explicitly rather than proceeding silently.
