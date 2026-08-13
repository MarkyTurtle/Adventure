import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ItemStack } from "@adventure/shared";
import { World } from "../world";
import { createCharacterSheet } from "../character";
import { OutputChannel } from "../channel";
import { dispatchCommand } from "./index";

function fakeChannel(): OutputChannel {
  return {
    output: vi.fn(),
    broadcast: vi.fn(),
    sendState: vi.fn(),
    sendSheet: vi.fn(),
    moveRoom: vi.fn(),
    disconnectUser: vi.fn().mockReturnValue(true),
  };
}

function addPlayer(world: World, username: string, location: string, inventory: ItemStack[] = []) {
  const sheet = createCharacterSheet(username);
  sheet.location = location;
  sheet.inventory = inventory;
  world.players.set(username, { sheet, socketId: `socket-${username}`, isAdmin: false });
  return sheet;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("search (room)", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("finds the room's hidden item on a successful check", () => {
    addPlayer(world, "alice", "bone_room");
    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("search", world, "alice", channel);
    expect(world.foundHiddenItems.has("brass_key")).toBe(true);
    expect(world.itemsInRoom("bone_room")).toContainEqual({ itemId: "brass_key", quantity: 1 });
  });

  it("finds nothing on a failed check", () => {
    addPlayer(world, "alice", "bone_room");
    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed failure
    dispatchCommand("search", world, "alice", channel);
    expect(world.foundHiddenItems.has("brass_key")).toBe(false);
  });
});

describe("search <player>", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("reveals only items at or under the perception/theft threshold on success", () => {
    addPlayer(world, "alice", "clearing", [
      { itemId: "silver_coin", quantity: 1 }, // value 15
      { itemId: "golden_idol", quantity: 1 }, // value 90
    ]);
    const bob = addPlayer(world, "bob", "clearing");
    bob.attributes.perception = 50; // threshold = 50 + 0/2 = 50
    bob.skills.theft = 0;

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("search alice", world, "bob", channel);

    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("silver coin"));
    expect(channel.output).not.toHaveBeenCalledWith("bob", expect.stringContaining("golden idol"));
  });

  it("notifies the target when the searcher is noticed", () => {
    addPlayer(world, "alice", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    addPlayer(world, "bob", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed failure
    dispatchCommand("search alice", world, "bob", channel);

    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("they notice you looking"));
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("You notice bob"));
  });

  it("refuses to search a player who isn't in the room", () => {
    addPlayer(world, "bob", "clearing");
    dispatchCommand("search alice", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("don't see alice"));
  });
});
