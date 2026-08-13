# Architecture

## Packages

The repo is an npm-workspaces monorepo with three packages, each with its own `tsconfig.json` and build
step. There are no TypeScript project references — `server` and `client` depend on `shared`'s **compiled**
`dist` output (via `Node10` module resolution), not its source. That's why `shared` must be built before
the others, and why editing `shared/src` requires a manual rebuild (see
[getting-started.md](getting-started.md)).

`shared` compiles to CommonJS (matching `server`, which `require()`s it transparently under the hood).
`client`'s Vite dev server and production build both need extra configuration to consume that — see
[getting-started.md](getting-started.md#shared-exports-a-value-functionconst-not-just-types) — because
Vite resolves workspace-linked packages by real filesystem path, which skips the CJS→ESM conversion it
normally reserves for `node_modules` dependencies. That gap is invisible for type-only imports (erased at
compile time) and only bites when `client` imports an actual runtime value from `shared`.

```
packages/
  shared/   TypeScript types + Socket.IO event contracts, imported by both server and client
  server/   Express + Socket.IO game server, SQLite persistence
  client/   Vite + vanilla TS terminal UI, socket.io-client
```

## Runtime shape

One server process holds the entire game world in memory. There is no horizontal scaling story, no
message queue, no separate game-state service — `World` in `packages/server/src/engine/world.ts` *is*
the game state, constructed once in `index.ts` and mutated directly by command handlers as players act.
SQLite exists purely to persist accounts, character sheets, and world/puzzle state across restarts, not as
the live source of truth while the server is running (see [persistence.md](persistence.md)).

```
Client (browser)                    Server (single Node process)
┌─────────────────┐   Socket.IO    ┌──────────────────────────────┐
│ main.ts          │◄─────────────►│ session/connection.ts        │
│  ├─ ws-client.ts │   login/       │  binds socket ↔ username     │
│  ├─ ui/terminal   │   command/    │  builds OutputChannel        │
│  └─ ui/sidebar    │   output/     │            │                  │
└─────────────────┘   event/       │            ▼                  │
                       state/sheet │  engine/commands/*  (verbs)   │
                                    │            │                  │
                                    │            ▼                  │
                                    │  engine/world.ts (in-memory)  │
                                    │            │                  │
                                    │            ▼                  │
                                    │  persistence/db.ts (SQLite)   │
                                    └──────────────────────────────┘
```

## Server: engine vs. transport

The game engine (`engine/`) is deliberately decoupled from Socket.IO. Command handlers never import `io`
or a `Socket` — they only see an `OutputChannel` (`engine/channel.ts`), an interface with methods like
`output`, `broadcast`, `sendState`. The concrete implementation, which actually calls `io.to(...).emit(...)`,
is built in `session/connection.ts` and passed in.

This means the whole game engine (rooms, items, puzzles, commands, skill checks) could be unit-tested or
reused with a different transport without touching engine code — the only thing that would need to change
is the `OutputChannel` implementation.

### Command dispatch

`engine/commands/index.ts` implements a verb-table dispatcher: raw input is parsed into `{ verb, args }`
(`engine/parser.ts`), movement words are special-cased first (`north`/`n`/`go north` all resolve to a
`Direction`), then the verb is looked up in `VERB_HANDLERS` (with aliases like `l` → `look`). Every handler
is a plain function `(ctx: CommandContext) => void`, where `ctx` bundles `world`, `username`, `args`, and
`channel`. This makes adding a new command a matter of writing one handler function and one map entry —
see [game-content.md](game-content.md).

Command handlers are grouped by theme, one file per group: `movement.ts`, `look.ts`, `item-actions.ts`
(take/drop), `search.ts` (room search and sizing up another player's inventory), `say.ts` (magic words),
`combat.ts` (attack/heal), `theft.ts` (steal/plant), `meta.ts` (inventory/sheet/who/help), and `admin.ts`
(kick/promote/reset — admin-only, gated by `requireAdmin`). `targeting.ts` holds `resolveRoommate`, a
shared helper for resolving a typed player name to a connected username in the same room, used by
`search.ts`, `combat.ts`, and `theft.ts`.

### World state

`World` (`engine/world.ts`) holds:
- Static content loaded once at construction: room graph (`rooms.ts`), item catalog (`items.ts`).
- Live, mutable state: which players are connected (`players: Map<username, PlayerSession>`), which items
  are currently in which room, and **global** puzzle-solved state (`unlockedExits`, `foundHiddenItems`).

Puzzle state being global (not per-character) is an intentional design choice: once any player unlocks a
door or finds a hidden item, it's unlocked/found for everyone from then on. See `engine/puzzles.ts` for
the puzzle definitions this applies to.

Each connected player's mutable character data (attributes, skills, inventory, location, health, status
effects) lives on their `CharacterSheet`, held in their `PlayerSession` in `world.players`. That's the
same object that gets serialized to SQLite on autosave/disconnect and rehydrated on login.

Attributes are rolled once at character creation (`engine/character.ts`) from a fixed point pool spread
randomly across all nine attributes within a `[3, 8]` per-attribute range — every new character gets the
same overall total, just distributed differently, so no one can luck into a stronger (or weaker) character
than anyone else. `engine/statusEffects.ts` layers *temporary* modifiers on top (e.g. an item's
`onPickupEffect`) without touching the rolled base value; `effectiveAttribute`/`effectiveAttributes` are
what command handlers and `SheetPayload` actually read, base value plus any active modifiers, clamped to a
minimum of 1. `@adventure/shared`'s `attributeBand` maps an effective value to a human-readable tier
(Novice through Legend) for display — see `packages/client/src/ui/sidebar.ts`.

## Client

No framework — `main.ts` reads the two static screens already in `index.html` (login form, game screen)
and wires DOM events directly to socket calls. All game state displayed to the player (room description,
inventory, stats) comes from server-pushed payloads (`state`, `sheet`) rather than being computed
client-side; the client is a thin renderer, not a second copy of the game logic. See
[protocol.md](protocol.md) for the exact payload shapes.
