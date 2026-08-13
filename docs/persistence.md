# Accounts and persistence

## Storage

Accounts and character data are stored in SQLite via Node's built-in `node:sqlite` module (no ORM, no
external SQLite package) — see `packages/server/src/persistence/db.ts`. The database file lives at
`packages/server/data/adventure.sqlite`, created automatically on server startup; the `data/` directory
is gitignored.

Two tables: `accounts` (per-player) and `world_state` (a single row holding the room/puzzle state
described below).

### `accounts`

| column | contents |
|---|---|
| `username` | primary key, plaintext |
| `password_hash` | bcrypt hash (`bcryptjs`, cost factor 10) — the raw password is never stored |
| `attributes` | JSON-serialized `Attributes` (base rolled values, not the effective/buffed ones) |
| `skills` | JSON-serialized `Skills` |
| `inventory` | JSON-serialized array of `{ itemId, quantity }` stacks |
| `location` | current room id, plain text |
| `is_admin` | `0`/`1` |
| `health` / `max_health` | current/max hit points |
| `status_effects` | JSON-serialized array of active `StatusEffect`s (temporary attribute modifiers) |

Columns added after the table's initial creation (`is_admin`, `health`, `max_health`, `status_effects`)
are backfilled on existing databases via `ALTER TABLE ... ADD COLUMN` migrations run at startup in
`db.ts` — see that file if you're adding another column the same way.

### `world_state`

A single row (`id = 1`, enforced by a `CHECK` constraint) holding everything `World` tracks that isn't a
per-player `CharacterSheet` — see `WorldState` in `engine/world.ts`:

| column | contents |
|---|---|
| `unlocked_exits` | JSON array of `${roomId}:${direction}` keys — see `LOCKED_EXITS` in `engine/puzzles.ts` |
| `found_hidden_items` | JSON array of item ids revealed by `search` — see `SEARCHABLE_ROOMS` |
| `items_by_room` | JSON object of `roomId -> ItemStack[]`, the live item placement per room |
| `depleted_at` | JSON object of `${roomId}:${itemId} -> epoch ms`, pending respawn timers |

`World.getPersistableState()`/`World.restoreState()` convert between this shape and the live `Map`/`Set`s
on `World` — `restoreState` silently drops any entry whose room or item id no longer exists in the current
content (e.g. after a room/item is removed in a later version), rather than restoring stale state or
letting a later lookup crash on an unknown id.

## Login = registration

There's no separate signup flow. `authenticate(username, password)` (`session/auth.ts`):

1. Validates the username (≥3 chars, `[a-zA-Z0-9_]+`) and password (≥4 chars).
2. If the username already has an account, compares the password against the stored bcrypt hash.
3. If it doesn't, registers it on the spot: hashes the password and creates a fresh character sheet
   (`createCharacterSheet` — attributes rolled from a fixed, balanced point pool, zeroed skills, empty
   inventory, starting room and health — see [architecture.md](architecture.md#world-state)).

This is a deliberate hobby-project simplification (see the comment on `authenticate`) — there's no email,
no password reset, no session tokens, and no rate limiting on login attempts. Fine for a small
invite-only game; would need hardening before being exposed publicly at any scale.

## When data is written

- **On registration** — `createAccount` inserts the new row immediately.
- **Autosave** — every 60 seconds (`AUTOSAVE_INTERVAL_MS` in `packages/server/src/index.ts`), the server
  calls `saveCharacter` for every currently-connected player's sheet, then `saveWorldState` once for the
  whole world (`world.getPersistableState()`).
- **On disconnect** — `session/connection.ts` calls `saveCharacter` once more before removing the player
  from `World`, so the last ~60s of activity isn't lost on a normal disconnect. World state (puzzle
  progress, room item stock) isn't re-saved on disconnect — it isn't tied to any one player, so the next
  autosave tick covers it.

There is no write on every single action — only autosave (and, for a player's own sheet, disconnect)
persist to SQLite. A server crash can lose up to a minute of the most recent activity: a player's last
minute of actions, and/or the most recent puzzle solved or item moved by anyone.

## When data is read

- **Accounts** — only at login: `getAccount(username)` loads the row and reconstructs a full
  `CharacterSheet`, backfilling any attribute/skill added to the game after that row was originally saved
  (`fillMissingStats`) so older accounts don't come back with `undefined`/missing stats. Once a player is
  connected, all reads/writes happen against the in-memory `CharacterSheet` held in `World.players` (see
  [architecture.md](architecture.md#world-state)) — SQLite is not consulted again until the next login.
- **World state** — only once, at server startup (`index.ts` calls `loadWorldState()` right after
  constructing `World`, before any player can connect). From then on the in-memory `World` is the sole
  source of truth for the running process, same as account data.
