# Accounts and persistence

## Storage

Accounts and character data are stored in SQLite via Node's built-in `node:sqlite` module (no ORM, no
external SQLite package) — see `packages/server/src/persistence/db.ts`. The database file lives at
`packages/server/data/adventure.sqlite`, created automatically on server startup; the `data/` directory
is gitignored.

Single table, `accounts`:

| column | contents |
|---|---|
| `username` | primary key, plaintext |
| `password_hash` | bcrypt hash (`bcryptjs`, cost factor 10) — the raw password is never stored |
| `attributes` | JSON-serialized `Attributes` |
| `skills` | JSON-serialized `Skills` |
| `inventory` | JSON-serialized array of item ids |
| `location` | current room id, plain text |

## Login = registration

There's no separate signup flow. `authenticate(username, password)` (`session/auth.ts`):

1. Validates the username (≥3 chars, `[a-zA-Z0-9_]+`) and password (≥4 chars).
2. If the username already has an account, compares the password against the stored bcrypt hash.
3. If it doesn't, registers it on the spot: hashes the password and creates a fresh character sheet
   (`createCharacterSheet` — randomly rolled attributes, zeroed skills, empty inventory, starting room).

This is a deliberate hobby-project simplification (see the comment on `authenticate`) — there's no email,
no password reset, no session tokens, and no rate limiting on login attempts. Fine for a small
invite-only game; would need hardening before being exposed publicly at any scale.

## When data is written

- **On registration** — `createAccount` inserts the new row immediately.
- **Autosave** — every 60 seconds (`AUTOSAVE_INTERVAL_MS` in `packages/server/src/index.ts`), the server
  calls `saveCharacter` for every currently-connected player's sheet.
- **On disconnect** — `session/connection.ts` calls `saveCharacter` once more before removing the player
  from `World`, so the last ~60s of activity isn't lost on a normal disconnect.

There is no write on every single action — only autosave and disconnect persist to SQLite. A server crash
can lose up to a minute of the most recent activity for connected players.

## When data is read

Only at login: `getAccount(username)` loads the row and reconstructs a full `CharacterSheet`. Once a
player is connected, all reads/writes happen against the in-memory `CharacterSheet` held in
`World.players` (see [architecture.md](architecture.md#world-state)) — SQLite is not consulted again
until the next login.
