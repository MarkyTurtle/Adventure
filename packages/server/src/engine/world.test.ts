import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { World } from "./world";
import { createCharacterSheet } from "./character";

function addPlayer(world: World, username: string, location?: string) {
  const sheet = createCharacterSheet(username);
  if (location) sheet.location = location;
  world.players.set(username, { sheet, socketId: `socket-${username}`, isAdmin: false });
  return sheet;
}

describe("World", () => {
  let world: World;

  beforeEach(() => {
    world = new World();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("places starting items in their rooms", () => {
    expect(world.itemsInRoom("cabin")).toEqual([{ itemId: "lantern", quantity: 1 }]);
    expect(world.itemsInRoom("clearing")).toEqual([]);
  });

  it("moves items between rooms", () => {
    expect(world.removeItemFromRoom("cabin", "lantern", 1)).toBe(1);
    expect(world.itemsInRoom("cabin")).toEqual([]);
    world.addItemToRoom("clearing", "lantern", 1);
    expect(world.itemsInRoom("clearing")).toEqual([{ itemId: "lantern", quantity: 1 }]);
  });

  it("respawns depleted stock after its configured interval, but not before", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    expect(world.removeItemFromRoom("debris_room", "rusty_knife", 1)).toBe(1);
    expect(world.itemsInRoom("debris_room")).toEqual([]);

    vi.setSystemTime(5 * 60_000 - 1);
    expect(world.itemsInRoom("debris_room")).toEqual([]);

    vi.setSystemTime(5 * 60_000);
    expect(world.itemsInRoom("debris_room")).toEqual([{ itemId: "rusty_knife", quantity: 1 }]);
  });

  it("cancels a pending respawn timer once stock is topped back up by hand", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    world.removeItemFromRoom("stream_bank", "silver_coin", 1); // arms a respawn at t=0
    world.addItemToRoom("stream_bank", "silver_coin", 1); // cancels it

    vi.setSystemTime(100_000);
    world.removeItemFromRoom("stream_bank", "silver_coin", 1); // arms a fresh respawn at t=100_000

    // If the first timer hadn't been cancelled, it would have fired at t=180_000 (3min from t=0).
    vi.setSystemTime(100_000 + 3 * 60_000 - 1);
    expect(world.itemsInRoom("stream_bank")).toEqual([]);

    vi.setSystemTime(100_000 + 3 * 60_000);
    expect(world.itemsInRoom("stream_bank")).toEqual([{ itemId: "silver_coin", quantity: 1 }]);
  });

  it("hides room contents and description in the dark without a light source", () => {
    addPlayer(world, "alice", "tight_crack");
    const state = world.buildStateFor("alice");
    expect(state.room.dark).toBe(true);
    expect(state.room.description).toMatch(/pitch dark/i);
    expect(state.itemsHere).toEqual([]);
  });

  it("reveals the room normally once the player is carrying a light", () => {
    const sheet = addPlayer(world, "alice", "tight_crack");
    sheet.inventory.push({ itemId: "lantern", quantity: 1 });
    const state = world.buildStateFor("alice");
    expect(state.room.dark).toBe(false);
    expect(state.room.description).not.toMatch(/pitch dark/i);
  });

  it("lists other players in the room but excludes the requester", () => {
    addPlayer(world, "alice", "clearing");
    addPlayer(world, "bob", "clearing");
    addPlayer(world, "carol", "cabin");
    const state = world.buildStateFor("alice");
    expect(state.playersHere).toEqual(["bob"]);
  });

  it("reflects a locked exit's state in the room description, and updates once unlocked", () => {
    addPlayer(world, "alice", "locked_door_area");
    expect(world.buildStateFor("alice").room.description).toMatch(/it's locked/i);

    world.unlockedExits.add("locked_door_area:east");
    expect(world.buildStateFor("alice").room.description).toMatch(/unlocked/i);
    expect(world.buildStateFor("alice").room.description).not.toMatch(/it's locked/i);
  });

  it("throws for unknown rooms and items", () => {
    expect(() => world.getRoom("nowhere")).toThrow();
    expect(() => world.getItem("nothing")).toThrow();
  });

  describe("persistable world state", () => {
    it("snapshots unlocked exits, found hidden items, room stock, and pending respawns", () => {
      vi.useFakeTimers();
      vi.setSystemTime(1000);

      world.unlockedExits.add("locked_door_area:east");
      world.foundHiddenItems.add("brass_key");
      world.removeItemFromRoom("debris_room", "rusty_knife", 1); // arms a respawn timer

      expect(world.getPersistableState()).toEqual({
        unlockedExits: ["locked_door_area:east"],
        foundHiddenItems: ["brass_key"],
        itemsByRoom: expect.objectContaining({ debris_room: [], cabin: [{ itemId: "lantern", quantity: 1 }] }),
        depletedAt: { "debris_room:rusty_knife": 1000 },
      });
    });

    it("restores a snapshot taken from another World instance", () => {
      world.unlockedExits.add("locked_door_area:east");
      world.foundHiddenItems.add("brass_key");
      world.addItemToRoom("clearing", "silver_coin", 3);
      const snapshot = world.getPersistableState();

      const fresh = new World();
      fresh.restoreState(snapshot);

      expect(fresh.unlockedExits.has("locked_door_area:east")).toBe(true);
      expect(fresh.foundHiddenItems.has("brass_key")).toBe(true);
      expect(fresh.itemsInRoom("clearing")).toEqual([{ itemId: "silver_coin", quantity: 3 }]);
    });

    it("resumes a respawn timer restored from a snapshot", () => {
      vi.useFakeTimers();
      vi.setSystemTime(0);
      world.removeItemFromRoom("debris_room", "rusty_knife", 1);
      const snapshot = world.getPersistableState();

      const fresh = new World();
      fresh.restoreState(snapshot);
      expect(fresh.itemsInRoom("debris_room")).toEqual([]);

      vi.setSystemTime(5 * 60_000);
      expect(fresh.itemsInRoom("debris_room")).toEqual([{ itemId: "rusty_knife", quantity: 1 }]);
    });

    it("drops snapshot entries referencing rooms/items no longer in the current content", () => {
      const fresh = new World();
      expect(() =>
        fresh.restoreState({
          unlockedExits: ["nowhere:north"],
          foundHiddenItems: ["nothing"],
          itemsByRoom: { nowhere: [{ itemId: "nothing", quantity: 1 }] },
          depletedAt: { "nowhere:nothing": Date.now() },
        }),
      ).not.toThrow();

      expect(fresh.unlockedExits.size).toBe(0);
      expect(fresh.foundHiddenItems.size).toBe(0);
      expect(fresh.getPersistableState().itemsByRoom).not.toHaveProperty("nowhere");
      expect(fresh.getPersistableState().depletedAt).not.toHaveProperty("nowhere:nothing");
    });
  });
});
