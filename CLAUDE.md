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

There is no test suite and no lint/formatter config in this repo currently — don't invent `npm test` or `npm run lint` commands.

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
- `engine/commands/` — verb-dispatch command layer. `index.ts` maps verb strings (with aliases like `l`/`look`, `i`/`inventory`) to handler functions; movement direction words (`north`/`n`/`go north`) are resolved specially before the verb table. Every handler receives a `CommandContext { world, username, args, channel }` and talks to players **only** through the `OutputChannel` interface (`engine/channel.ts`) — handlers never touch Socket.IO directly, which keeps the game engine transport-agnostic. The concrete `OutputChannel` (wrapping `io`) lives in `session/connection.ts`. Add new verbs by adding a handler file here and registering it in `VERB_HANDLERS`.
- `engine/rooms.ts`, `engine/items.ts` — static world content: the room graph (`exits`) and item catalog. This is where new rooms/items get added.
- `engine/puzzles.ts` — static puzzle content, all keyed by `roomId` or `` `${roomId}:${direction}` ``: `EXIT_GATES` (attribute+skill check to pass an exit), `LOCKED_EXITS` (item-gated exits, unlocked globally once opened by anyone), `SEARCHABLE_ROOMS` (hidden items revealed by `search`, found globally once), `MAGIC_WORD_EFFECTS` (`say <word>` teleports, optionally gated by a check). This is where new puzzles/secrets get added.
- `engine/skills.ts` — the shared skill-check primitive (`skillCheck`: d100 roll-under against `attribute*10 + skill`) and learn-by-doing skill improvement (`maybeImproveSkill`), used by movement, search, and say whenever a check gates something.
- `session/auth.ts` — `authenticate()` combines login and registration: an unknown username is auto-registered (bcrypt-hashed password, fresh character sheet) on first login rather than going through a separate signup flow.
- `session/connection.ts` — Socket.IO glue: binds a socket to a username for the connection's lifetime, builds the `OutputChannel`, and wires the `login`/`command`/`disconnect` events. Commands are dispatched inside a try/catch so a handler bug doesn't crash the socket.
- `persistence/db.ts` — SQLite via the built-in `node:sqlite` module (no ORM). Single `accounts` table; character sheet fields (`attributes`, `skills`, `inventory`) are stored as JSON text columns. DB file lives at `packages/server/data/adventure.sqlite` (gitignored, created on startup).

**`packages/client`** — no framework; `main.ts` wires DOM forms directly to `ws-client.ts` (a thin `socket.io-client` wrapper) and two view modules: `ui/terminal.ts` (append-only scrollback log) and `ui/sidebar.ts` (room/attributes/skills/inventory panel). The client holds no independent game state — everything shown is derived from the server-pushed `state`/`sheet`/`output`/`event` payloads.

## Design notes worth preserving

- Puzzle-solved state (`unlockedExits`, `foundHiddenItems`) is intentionally **global**, not per-character — once one player unlocks a door or finds a hidden item, it stays that way for everyone. Keep this in mind when touching `puzzles.ts` or `World`.
- The engine/transport split via `OutputChannel` is deliberate — avoid reaching for `io`/`socket` inside `engine/`.
