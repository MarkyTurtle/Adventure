# Client/server protocol

All communication between client and server is a single Socket.IO connection. The event contract is
defined once, in `packages/shared/src/protocol.ts`, and imported by both sides — that file is the
authoritative reference; this page explains how the pieces fit together.

## Connection lifecycle

1. Client calls `connect()` (`packages/client/src/ws-client.ts`), which opens the Socket.IO connection
   with `autoConnect: true`. `main.ts` calls this eagerly as soon as the login screen's module loads
   (not lazily on first login attempt), so the handshake happens while the player is still typing
   credentials rather than stacking in front of the first room description. `connect()` is idempotent —
   later callers (`login`, `changePassword`, post-logout reconnect) get the same socket, reconnecting it
   if needed.
2. Client emits `login` with `{ username, password }` and an acknowledgement callback.
3. Server's `session/connection.ts` handler calls `authenticate()` (see [persistence.md](persistence.md)).
   - On failure, the callback resolves `{ ok: false, message }` and the socket is not yet bound to a
     character — the player can retry `login` on the same connection.
   - On success, the socket is bound to that username for the lifetime of the connection (one character
     per connection; a second `login` attempt on the same socket is rejected, as is logging into a
     character that's already connected elsewhere).
4. On successful login the server immediately pushes a welcome `output`, a `state` snapshot, and a `sheet`
   snapshot, and broadcasts the player's arrival to others in the room.
5. From then on, the client sends free-text `command` events; the server parses and dispatches them
   (see [architecture.md](architecture.md#command-dispatch)) and pushes `output`/`event`/`state`/`sheet`
   events back as the command's effects.
6. On socket disconnect, the server saves the character to SQLite and broadcasts a departure message to
   the room.

## Events: client → server (`ClientToServerEvents`)

| Event | Payload | Notes |
|---|---|---|
| `login` | `LoginPayload` (`{ username, password, force? }`), ack `(result: LoginResult) => void` | Registers on first use of a username, authenticates on subsequent ones. `force: true` kicks any existing session for that account instead of rejecting the login. |
| `command` | raw string | Free-text command line, e.g. `"take lantern"`, `"north"`, `"attack goblin"`, `"say echo"`. |
| `changePassword` | `ChangePasswordPayload` (`{ username, currentPassword, newPassword }`), ack `(result: ChangePasswordResult) => void` | `username` is only used pre-login; an already-authenticated connection always changes its own account regardless of what's sent. |

## Events: server → client (`ServerToClientEvents`)

| Event | Payload | When |
|---|---|---|
| `output` | string | Private narration in response to the acting player's own command. |
| `event` | string | Broadcast narration visible to others in the same room (e.g. another player arriving). |
| `state` | `StatePayload` | Full room snapshot — sent after movement, `look`, or anything that changes what's visible in the room. |
| `sheet` | `SheetPayload` | Attributes/skills/inventory snapshot — sent after anything that changes character stats or inventory. |
| `error` | string | Protocol-level errors (e.g. sending `command` before logging in). |

The server never sends partial/delta updates for `state` or `sheet` — each is always the full current
snapshot, so the client can render it directly without merging.

## Payload shapes

```ts
interface StatePayload {
  room: RoomView;        // { id, name, description, exits, dark }
  itemsHere: ItemSummary[]; // [{ id, name, quantity, label }]
  playersHere: string[]; // usernames, excluding the recipient
}

interface SheetPayload {
  attributes: Attributes;  // effective values (base roll + active status effects) — see architecture.md
  skills: Skills;
  inventory: ItemSummary[];
  health: number;
  maxHealth: number;
  statusEffects: StatusEffect[]; // active temporary attribute modifiers, with label/expiry
}
```

See `ATTRIBUTE_NAMES`/`SKILL_NAMES` in `packages/shared/src/game-types.ts` for the full field lists —
nine attributes, nine skills — rather than relying on this doc staying in sync with them.

Note `StatePayload.room.description` is already dark-adjusted server-side (it becomes a fixed "pitch
dark" string, and `itemsHere` is emptied, when the room is dark and the player has no light source) — the
client doesn't need its own darkness logic.

## Adding a new event

1. Add the event signature to `ClientToServerEvents` or `ServerToClientEvents` in
   `packages/shared/src/protocol.ts` (add any new payload types to the same file or `game-types.ts`).
2. Rebuild `shared` (`npm run build --workspace=packages/shared` — see
   [getting-started.md](getting-started.md#important-shared-is-not-watched)). If you're adding a runtime
   value (a function/const, not just a type) that `client` will import — e.g. a formatting helper — see
   the CommonJS gotcha in
   [getting-started.md](getting-started.md#shared-exports-a-value-functionconst-not-just-types).
3. Implement the emit/handle side in `session/connection.ts` (server) and `ws-client.ts`/`main.ts`
   (client). TypeScript will flag call sites that don't match the new contract on both ends.
