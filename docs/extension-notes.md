# Extension notes

The other docs in this folder ([architecture.md](architecture.md), [persistence.md](persistence.md),
[game-content.md](game-content.md), [protocol.md](protocol.md)) describe the system as it stands today —
a well-factored, single-process hobby MUD that's easy to extend with new rooms/items/puzzles/commands
without touching the engine. This doc is forward-looking: where today's design choices are deliberate
tradeoffs that will bend (or break) as the game grows, and the concrete change to make *when* that
happens. Ordered by how soon each is likely to matter, not by size.

Consistent with the rest of this codebase's philosophy (see `docs/game-content.md`'s "note on scale"):
none of this should be built preemptively. Each item names its trigger — the point at which the current
design starts costing more than the change would.

## 1. World state didn't survive a restart — resolved

~~`World` held `unlockedExits`, `foundHiddenItems`, `itemsByRoom`, and `depletedAt` purely in memory, so a
crash or redeploy re-locked every door and re-hid every found item for everyone, and reset room item
stock.~~ Fixed: a `world_state` table is now written on the same `AUTOSAVE_INTERVAL_MS` tick as character
sheets (`packages/server/src/index.ts`) and loaded once at startup, before any player can connect
(`World.getPersistableState()`/`World.restoreState()` in `engine/world.ts`). See
[persistence.md](persistence.md#world_state) for the schema and `engine/world.test.ts` /
`persistence/db.test.ts` for the round-trip tests. Same tradeoff as character autosave: up to a minute of
world activity can still be lost on a crash, which is consistent with the rest of this doc's philosophy —
not worth closing further (e.g. write-on-every-action) until that minute is shown to actually matter.

## 2. Puzzle and item behavior are one flat `Record` per feature kind

`engine/puzzles.ts` has four parallel `Record<string, ...>`s (`EXIT_GATES`, `LOCKED_EXITS`,
`SEARCHABLE_ROOMS`, `MAGIC_WORD_EFFECTS`), each interpreted by different, purpose-built code in
`movement.ts`/`search.ts`/`say.ts`. Items have exactly one behavior hook, `onPickupEffect`
(`statusEffects.ts`), wired into `item-actions.ts`/`theft.ts` at the pickup call sites.

This is the right shape for four puzzle kinds and one item hook — genuinely simpler than an abstraction
layer would be. The trigger to revisit it is **adding a fifth puzzle kind or a second item hook**
(`onDrop`, `onUse`, `onEquip`, consumables): at that point each new kind is "add a new global `Record` +
teach a new command handler to check it," which starts to fan out. Once that happens, consider a single
`RoomFeature`/`ItemBehavior` interface with a `kind` discriminant that command handlers dispatch through
generically, rather than a new bespoke `Record` and a new `if` per handler. Don't build this ahead of the
second/fifth case — the current four-Records model is easier to read for exactly the content it has now.

## 3. No cross-cutting layer over command dispatch

`VERB_HANDLERS` (`engine/commands/index.ts`) is a flat verb → handler map; the only cross-cutting check is
`requireAdmin`, called ad hoc at the top of each admin handler. There's no per-command cooldown/rate
limiting, no command logging/analytics, and no permission tier between "anyone" and "admin."

Fine as-is. Trigger to add a middleware layer (wrap each handler with a small
`compose(requireAdmin, rateLimit(...), handler)`-style helper rather than duplicating checks): a second
cross-cutting concern shows up — e.g. attack/heal cooldowns, or a moderator tier below full admin. One
ad hoc check (today's `requireAdmin`) doesn't justify the abstraction; two or three independent ones would.

## 4. Single in-memory `World` — no multi-process story

Explicitly accepted today (see `architecture.md`'s "Runtime shape"): one Node process holds all game
state, and Socket.IO runs without a cross-instance adapter. This is fine until either (a) one process
can't handle the concurrent player count, or (b) you need zero-downtime deploys without the restart-loses-
puzzle-state problem in §1 forcing a maintenance window.

If that trigger arrives, the path is: externalize `World`'s live state (Redis is the natural fit — sets
and hashes map cleanly onto `unlockedExits`/`foundHiddenItems`/`itemsByRoom`), and add the Socket.IO Redis
adapter so `broadcast`/room messages cross process boundaries. Note this substantially overlaps with §1's
fix (both need world state outside a single process's memory) — if §1 and this ever get done together,
consider going straight to Redis instead of SQLite for the world-state table, so it isn't done twice.
Not worth doing before either trigger — it adds an operational dependency (Redis) for no benefit at
current scale.

## 5. Protocol's narration channel is coarse-grained

`ServerToClientEvents` (`packages/shared/src/protocol.ts`) has exactly two narration events: `output`
(private, to the acting player) and `event` (broadcast to the room). Combat, theft, magic words, and plain
room chatter all flow through these same two channels as plain strings.

Fine while the client only ever appends everything to one scrollback log. Trigger to extend the contract:
a client feature that needs to *distinguish* message kinds — a separate combat log, filterable chat, or
color-coding damage vs. flavor text. At that point, prefer adding a `kind` field to the existing
`output`/`event` payloads (e.g. `{ text: string; kind?: "combat" | "chat" | "system" }`) over new
top-level events — it's a smaller change to `shared` and every existing call site keeps working with
`kind` defaulting to plain narration.

## 6. Client has no rendering abstraction

`main.ts` (227 lines) wires DOM events straight to socket calls and mutates the DOM directly; `ui/sidebar.ts`
and `ui/terminal.ts` are small, single-purpose render functions. This is appropriate at the current UI
surface (login form, scrollback, one sidebar) and keeps the "client is a thin renderer of server state"
property called out in `architecture.md` easy to see.

Trigger to introduce even a minimal pattern (a tiny `state → render` pub/sub, not a framework): the UI
gains a third or fourth independently-updating panel, or `main.ts` starts accumulating manual DOM
diffing/show-hide logic beyond what it has today. Reach for the smallest thing that removes the
duplication first (a shared `renderIf(el, condition)` helper, say) before reaching for a framework —
the codebase's no-framework choice is deliberate and worth preserving as long as it's cheap to.

## 7. No observability beyond `console.error`

`session/connection.ts` logs command-handler exceptions to the console; there's no structured logging,
no metrics (player count over time, command frequency, error rates), and `/health` only reports
`playersOnline`. Not a problem for a hobby deployment you can watch by eye.

Trigger: once the server runs somewhere you're not actively watching (unattended hosting, more than a
handful of concurrent players), add structured logging around command dispatch and connection lifecycle
first — that alone (even without a metrics backend) makes production issues diagnosable after the fact
instead of only live.

## Already-flagged items

`persistence.md` already documents that auth (no rate limiting on login attempts, no password reset, no
session tokens) is a deliberate hobby-project simplification that "would need hardening before being
exposed publicly at any scale." Nothing to add here beyond pointing at it — it's the same category of
"fine now, revisit before a real trust boundary changes" as the items above.
