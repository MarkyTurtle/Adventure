# Adding game content

All game content lives as plain data structures under `packages/server/src/engine/`. There's no content
editor or admin tool — you edit these files directly and restart (or let `tsx watch` restart the server
for you).

## Adding a room

Add an entry to the `ROOMS` array in `engine/rooms.ts`:

```ts
{
  id: "new_room",
  name: "New Room",
  description: "What the player sees on look.",
  exits: { north: "existing_room_id" },
  dark: true,            // optional — see "Dark rooms" below
  startingItems: ["some_item_id"], // optional — item ids from ITEMS
}
```

Then add a reverse exit from the room(s) that should connect to it, e.g. `south: "new_room"` on
`existing_room_id`. Exits are one-directional entries, so a two-way connection needs an entry on both
rooms.

### Dark rooms

Set `dark: true` and the server will substitute a fixed "pitch dark" description and hide `itemsHere` in
`StatePayload` for any player without the light item (`LIGHT_ITEM_ID` in `engine/items.ts`, currently the
`lantern`) — see `World.buildStateFor` in `engine/world.ts`. `search` and `take` also refuse to work in a
dark room without light (`engine/commands/search.ts`, `engine/commands/item-actions.ts`).

## Adding an item

Add an entry to the `ITEMS` array in `engine/items.ts`:

```ts
{
  id: "new_item",
  name: "shiny new item",
  description: "Flavor text for the item.",
  portable: true, // false = visible but can't be taken (handleTake checks this)
  value: 20,       // gates visibility in `search <player>` — see "Adding a command" and search.ts
  onPickupEffect: {  // optional — a temporary attribute buff/curse applied the moment it's picked up
    attribute: "perception",
    amount: 2,
    durationMs: 5 * 60_000,
    label: "the item's glow", // shown in the sidebar's status-effects list
  },
}
```

Reference the `id` from a room's `startingItems`, or from a puzzle definition (see below) if it should
appear only after the player does something.

Note: `description` is currently unused — no command renders an item's description (only room
descriptions are shown to players). It's still worth filling in for when an `examine <item>` command
gets added.

Item names are matched case-insensitively and by substring in `World.findItemIdByName` — keep names
distinct enough that `take key` doesn't accidentally match two different items.

## Adding a command (verb)

1. Write a handler in `engine/commands/` (or add to an existing file if it's thematically related):
   ```ts
   import { CommandContext } from "./types";

   export function handleFoo(ctx: CommandContext): void {
     const { world, username, args, channel } = ctx;
     // ... read/mutate world/session state, then respond via channel
     channel.output(username, "You foo.");
   }
   ```
2. Register it (plus any aliases) in `VERB_HANDLERS` in `engine/commands/index.ts`:
   ```ts
   foo: handleFoo,
   ```
3. Talk to the player only through `ctx.channel` (`output`, `broadcast`, `sendState`, `sendSheet`,
   `moveRoom`) — never reach for Socket.IO directly; see [architecture.md](architecture.md#engine-vs-transport).
4. If the command changes inventory or stats, call `channel.sendSheet(username)` afterward so the
   client's sidebar updates. If it changes what's visible in the room (movement, taking/dropping items,
   search revealing something), call `channel.sendState(username)`.
5. Add a line to `HELP_TEXT` in `engine/commands/meta.ts` so `help` documents the new command. Admin-only
   commands (see `admin.ts`) go in `ADMIN_HELP_TEXT` instead, gated by `requireAdmin(ctx)`.
6. If the command targets another connected player by name (like `attack`, `steal`, `search <player>`),
   resolve them with `resolveRoommate(ctx, targetName)` from `engine/commands/targeting.ts` rather than
   writing your own lookup — it handles case-insensitive matching and the "you don't see them here"
   output consistently.

## Adding a puzzle

All puzzle logic lives in `engine/puzzles.ts` as data, keyed by room id or `` `${roomId}:${direction}` ``.
Four kinds exist today, and the existing command handlers (`movement.ts`, `search.ts`, `say.ts`) already
know how to interpret them — usually you only need to add a data entry, not new code:

- **`EXIT_GATES`** — an attribute+skill check gates a specific exit (e.g. climbing up a cliff). Add a key
  `` `${roomId}:${direction}` `` with `attribute`, `skill`, `successText`, `failText`.
- **`LOCKED_EXITS`** — an exit requires a specific item in the mover's inventory. Once unlocked by anyone,
  it's unlocked for everyone (see the global-state note in [architecture.md](architecture.md)).
  `lockedRoomNote`/`openRoomNote` are appended to the room's `look` description so its locked/unlocked
  state is visible without attempting the exit — keep the base `description` in `rooms.ts` state-neutral
  (don't hardcode "It's locked" there) since these notes already cover it.
- **`SEARCHABLE_ROOMS`** — running `search` in a room can reveal a hidden item, gated by an attribute+skill
  check. Once found by anyone, it's a normal room item from then on.
- **`MAGIC_WORD_EFFECTS`** — saying a specific word in a specific room teleports the player, optionally
  gated by a check. Keyed by the room the word is spoken *in*; give the destination room its own entry
  (using the same word) if you want a way back.

All checks use `skillCheck(attributeValue, skillValue)` from `engine/skills.ts` (d100 roll-under
`attribute*10 + skill`, clamped to `[5, 95]`), and successful *or* failed attempts have a chance to
improve the relevant skill via `maybeImproveSkill` — this is automatic for any puzzle expressed through
these four data structures.

## A note on scale

This content model (flat arrays/records in a few files) works well for a cave system of a few dozen
rooms. If content grows significantly, consider splitting `rooms.ts`/`items.ts`/`puzzles.ts` into
per-area files re-exported from an index — but don't do this preemptively; it isn't needed at the
current size.
