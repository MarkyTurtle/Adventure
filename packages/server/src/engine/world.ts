import {
  CharacterSheet,
  Direction,
  formatStackLabel,
  ItemDefinition,
  ItemStack,
  RoomDefinition,
  SheetPayload,
  StatePayload,
} from "@adventure/shared";
import { addStack, hasItem, removeStack, stackQuantity } from "./inventory";
import { ITEMS, LIGHT_ITEM_ID } from "./items";
import { LOCKED_EXITS } from "./puzzles";
import { ROOMS } from "./rooms";
import { effectiveAttributes } from "./statusEffects";

export interface PlayerSession {
  sheet: CharacterSheet;
  socketId: string;
  isAdmin: boolean;
}

/** A snapshot of `World`'s live, mutable room/puzzle state — everything that isn't a
 * `CharacterSheet` but still needs to survive a restart. See `getPersistableState`/`restoreState`. */
export interface WorldState {
  unlockedExits: string[];
  foundHiddenItems: string[];
  itemsByRoom: Record<string, ItemStack[]>;
  /** Keyed by `${roomId}:${itemId}`, value is the epoch ms a stock was depleted at. */
  depletedAt: Record<string, number>;
}

export class World {
  readonly rooms = new Map<string, RoomDefinition>();
  readonly items = new Map<string, ItemDefinition>();
  readonly players = new Map<string, PlayerSession>();
  readonly unlockedExits = new Set<string>();
  readonly foundHiddenItems = new Set<string>();

  private itemsByRoom = new Map<string, ItemStack[]>();
  /** Keyed by `${roomId}:${itemId}` — present only while a depleted stock is waiting to respawn. */
  private depletedAt = new Map<string, number>();

  constructor() {
    for (const room of ROOMS) this.rooms.set(room.id, room);
    for (const item of ITEMS) this.items.set(item.id, item);
    for (const room of ROOMS) {
      const stock = (room.startingItems ?? []).map(({ itemId, quantity }) => ({ itemId, quantity }));
      this.itemsByRoom.set(room.id, stock);
    }
  }

  getRoom(id: string): RoomDefinition {
    const room = this.rooms.get(id);
    if (!room) throw new Error(`Unknown room: ${id}`);
    return room;
  }

  getItem(id: string): ItemDefinition {
    const item = this.items.get(id);
    if (!item) throw new Error(`Unknown item: ${id}`);
    return item;
  }

  findItemIdByName(name: string): string | undefined {
    const lower = name.toLowerCase();
    for (const item of this.items.values()) {
      if (item.name.toLowerCase() === lower || item.name.toLowerCase().includes(lower)) {
        return item.id;
      }
    }
    return undefined;
  }

  private respawnRuleFor(roomId: string, itemId: string) {
    return this.getRoom(roomId).startingItems?.find((s) => s.itemId === itemId && s.respawnIntervalMs);
  }

  private resolveRespawns(roomId: string): void {
    for (const rule of this.getRoom(roomId).startingItems ?? []) {
      if (!rule.respawnIntervalMs) continue;
      const key = `${roomId}:${rule.itemId}`;
      const depletedSince = this.depletedAt.get(key);
      if (depletedSince === undefined) continue;
      if (Date.now() - depletedSince < rule.respawnIntervalMs) continue;

      const stock = this.itemsByRoom.get(roomId) ?? [];
      const current = stock.find((s) => s.itemId === rule.itemId);
      if (current) current.quantity = rule.quantity;
      else stock.push({ itemId: rule.itemId, quantity: rule.quantity });
      this.itemsByRoom.set(roomId, stock);
      this.depletedAt.delete(key);
    }
  }

  itemsInRoom(roomId: string): ItemStack[] {
    this.resolveRespawns(roomId);
    return (this.itemsByRoom.get(roomId) ?? []).map((s) => ({ ...s }));
  }

  removeItemFromRoom(roomId: string, itemId: string, quantity: number): number {
    this.resolveRespawns(roomId);
    const stock = this.itemsByRoom.get(roomId) ?? [];
    const removed = removeStack(stock, itemId, quantity);

    const rule = this.respawnRuleFor(roomId, itemId);
    if (rule) {
      const key = `${roomId}:${itemId}`;
      if (stackQuantity(stock, itemId) < rule.quantity && !this.depletedAt.has(key)) {
        this.depletedAt.set(key, Date.now());
      }
    }
    return removed;
  }

  addItemToRoom(roomId: string, itemId: string, quantity: number): void {
    if (!this.itemsByRoom.has(roomId)) this.itemsByRoom.set(roomId, []);
    const stock = this.itemsByRoom.get(roomId)!;
    addStack(stock, itemId, quantity);

    const rule = this.respawnRuleFor(roomId, itemId);
    if (rule && stackQuantity(stock, itemId) >= rule.quantity) {
      this.depletedAt.delete(`${roomId}:${itemId}`);
    }
  }

  /** Snapshots the live room/puzzle state for persistence. Does not include players/character
   * sheets — those are saved separately as each player's own `CharacterSheet`. */
  getPersistableState(): WorldState {
    const itemsByRoom: Record<string, ItemStack[]> = {};
    for (const [roomId, stock] of this.itemsByRoom) itemsByRoom[roomId] = stock.map((s) => ({ ...s }));

    const depletedAt: Record<string, number> = {};
    for (const [key, timestamp] of this.depletedAt) depletedAt[key] = timestamp;

    return {
      unlockedExits: [...this.unlockedExits],
      foundHiddenItems: [...this.foundHiddenItems],
      itemsByRoom,
      depletedAt,
    };
  }

  /** Overwrites live room/puzzle state with a previously persisted snapshot. Meant to be called
   * once at startup, before any player connects. Entries referencing a room/item id no longer in
   * the current content are dropped rather than restored, so a content change between deploys
   * can't resurrect stale state or crash a later lookup (e.g. `resolveRespawns`' `getRoom` call). */
  restoreState(state: WorldState): void {
    this.unlockedExits.clear();
    for (const key of state.unlockedExits) {
      if (this.rooms.has(key.split(":")[0])) this.unlockedExits.add(key);
    }

    this.foundHiddenItems.clear();
    for (const itemId of state.foundHiddenItems) {
      if (this.items.has(itemId)) this.foundHiddenItems.add(itemId);
    }

    for (const [roomId, stock] of Object.entries(state.itemsByRoom)) {
      if (!this.rooms.has(roomId)) continue;
      this.itemsByRoom.set(
        roomId,
        stock.filter((s) => this.items.has(s.itemId)),
      );
    }

    this.depletedAt.clear();
    for (const [key, timestamp] of Object.entries(state.depletedAt)) {
      if (this.rooms.has(key.split(":")[0])) this.depletedAt.set(key, timestamp);
    }
  }

  getSession(username: string): PlayerSession {
    const session = this.players.get(username);
    if (!session) throw new Error(`Player not connected: ${username}`);
    return session;
  }

  playersInRoom(roomId: string, excludeUsername?: string): string[] {
    const result: string[] = [];
    for (const [username, session] of this.players) {
      if (session.sheet.location === roomId && username !== excludeUsername) {
        result.push(username);
      }
    }
    return result;
  }

  hasLight(username: string): boolean {
    return hasItem(this.getSession(username).sheet.inventory, LIGHT_ITEM_ID);
  }

  private toSummaries(stacks: ItemStack[]): { id: string; name: string; quantity: number; label: string }[] {
    return stacks.map(({ itemId, quantity }) => {
      const item = this.getItem(itemId);
      return { id: itemId, name: item.name, quantity, label: formatStackLabel(item, quantity) };
    });
  }

  /** Base room description plus any locked/unlocked exit notes for the room's current state. */
  private describeRoom(room: RoomDefinition): string {
    let description = room.description;
    for (const direction of Object.keys(room.exits) as Direction[]) {
      const lock = LOCKED_EXITS[`${room.id}:${direction}`];
      if (!lock) continue;
      const note = this.unlockedExits.has(`${room.id}:${direction}`) ? lock.openRoomNote : lock.lockedRoomNote;
      description += ` ${note}`;
    }
    return description;
  }

  buildStateFor(username: string): StatePayload {
    const session = this.getSession(username);
    const room = this.getRoom(session.sheet.location);
    const isDark = !!room.dark && !this.hasLight(username);
    const stock = isDark ? [] : this.itemsInRoom(room.id);

    return {
      room: {
        id: room.id,
        name: room.name,
        description: isDark
          ? "It is pitch dark here. You can't make out anything without a light."
          : this.describeRoom(room),
        exits: Object.keys(room.exits) as Direction[],
        dark: isDark,
      },
      itemsHere: this.toSummaries(stock),
      playersHere: this.playersInRoom(room.id, username),
    };
  }

  buildSheetFor(username: string): SheetPayload {
    const sheet = this.getSession(username).sheet;
    return {
      attributes: effectiveAttributes(sheet), // also prunes expired status effects as a side effect
      skills: { ...sheet.skills },
      inventory: this.toSummaries(sheet.inventory),
      health: sheet.health,
      maxHealth: sheet.maxHealth,
      statusEffects: sheet.statusEffects.map((effect) => ({ ...effect })),
    };
  }
}
