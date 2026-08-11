import {
  CharacterSheet,
  Direction,
  ItemDefinition,
  RoomDefinition,
  SheetPayload,
  StatePayload,
} from "@adventure/shared";
import { ITEMS, LIGHT_ITEM_ID } from "./items";
import { ROOMS } from "./rooms";

export interface PlayerSession {
  sheet: CharacterSheet;
  socketId: string;
  isAdmin: boolean;
}

export class World {
  readonly rooms = new Map<string, RoomDefinition>();
  readonly items = new Map<string, ItemDefinition>();
  readonly players = new Map<string, PlayerSession>();
  readonly unlockedExits = new Set<string>();
  readonly foundHiddenItems = new Set<string>();

  private itemsByRoom = new Map<string, Set<string>>();

  constructor() {
    for (const room of ROOMS) this.rooms.set(room.id, room);
    for (const item of ITEMS) this.items.set(item.id, item);
    for (const room of ROOMS) {
      this.itemsByRoom.set(room.id, new Set(room.startingItems ?? []));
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

  itemsInRoom(roomId: string): string[] {
    return Array.from(this.itemsByRoom.get(roomId) ?? []);
  }

  removeItemFromRoom(roomId: string, itemId: string): boolean {
    return this.itemsByRoom.get(roomId)?.delete(itemId) ?? false;
  }

  addItemToRoom(roomId: string, itemId: string): void {
    if (!this.itemsByRoom.has(roomId)) this.itemsByRoom.set(roomId, new Set());
    this.itemsByRoom.get(roomId)!.add(itemId);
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
    return this.getSession(username).sheet.inventory.includes(LIGHT_ITEM_ID);
  }

  buildStateFor(username: string): StatePayload {
    const session = this.getSession(username);
    const room = this.getRoom(session.sheet.location);
    const isDark = !!room.dark && !this.hasLight(username);
    const itemIds = isDark ? [] : this.itemsInRoom(room.id);

    return {
      room: {
        id: room.id,
        name: room.name,
        description: isDark
          ? "It is pitch dark here. You can't make out anything without a light."
          : room.description,
        exits: Object.keys(room.exits) as Direction[],
        dark: isDark,
      },
      itemsHere: itemIds.map((id) => ({ id, name: this.getItem(id).name })),
      playersHere: this.playersInRoom(room.id, username),
    };
  }

  buildSheetFor(username: string): SheetPayload {
    const sheet = this.getSession(username).sheet;
    return {
      attributes: { ...sheet.attributes },
      skills: { ...sheet.skills },
      inventory: sheet.inventory.map((id) => ({ id, name: this.getItem(id).name })),
    };
  }
}
