import { beforeEach, describe, expect, it, vi } from "vitest";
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

function addPlayer(world: World, username: string, location: string) {
  const sheet = createCharacterSheet(username);
  sheet.location = location;
  world.players.set(username, { sheet, socketId: `socket-${username}`, isAdmin: false });
  return sheet;
}

describe("take/drop", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("takes a single item by default", () => {
    const alice = addPlayer(world, "alice", "cabin");
    dispatchCommand("take lantern", world, "alice", channel);
    expect(alice.inventory).toEqual([{ itemId: "lantern", quantity: 1 }]);
    expect(world.itemsInRoom("cabin")).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("alice", "You take the brass lantern.");
  });

  it("takes a requested quantity and caps it at what's available", () => {
    const alice = addPlayer(world, "alice", "debris_room");
    dispatchCommand("take 5 rusty knife", world, "alice", channel);
    expect(alice.inventory).toEqual([{ itemId: "rusty_knife", quantity: 1 }]);
    expect(channel.output).toHaveBeenCalledWith("alice", "You take the rusty knife.");
  });

  it("supports 'take all'", () => {
    const alice = addPlayer(world, "alice", "debris_room");
    dispatchCommand("take all rusty knife", world, "alice", channel);
    expect(alice.inventory).toEqual([{ itemId: "rusty_knife", quantity: 1 }]);
  });

  it("stacks onto an existing carried quantity instead of duplicating entries", () => {
    const alice = addPlayer(world, "alice", "debris_room");
    alice.inventory.push({ itemId: "rusty_knife", quantity: 2 });
    dispatchCommand("take rusty knife", world, "alice", channel);
    expect(alice.inventory).toEqual([{ itemId: "rusty_knife", quantity: 3 }]);
  });

  it("refuses take with a zero or negative quantity", () => {
    const alice = addPlayer(world, "alice", "debris_room");
    dispatchCommand("take 0 rusty knife", world, "alice", channel);
    expect(channel.output).toHaveBeenCalledWith("alice", "Take how many?");
    expect(alice.inventory).toEqual([]);
  });

  it("refuses to take what isn't there", () => {
    const alice = addPlayer(world, "alice", "clearing");
    dispatchCommand("take lantern", world, "alice", channel);
    expect(channel.output).toHaveBeenCalledWith("alice", "You don't see a lantern here.");
  });

  it("refuses to take in the dark without a light", () => {
    const alice = addPlayer(world, "alice", "stream_bank");
    dispatchCommand("take silver coin", world, "alice", channel);
    expect(channel.output).toHaveBeenCalledWith("alice", "It's too dark to find anything in here.");
    expect(alice.inventory).toEqual([]);
  });

  it("drops a requested quantity, capped at what's carried, back into the room", () => {
    const alice = addPlayer(world, "alice", "cabin");
    alice.inventory.push({ itemId: "rusty_knife", quantity: 3 });
    dispatchCommand("drop 5 rusty knife", world, "alice", channel);
    expect(alice.inventory).toEqual([]);
    expect(world.itemsInRoom("cabin")).toContainEqual({ itemId: "rusty_knife", quantity: 3 });
    expect(channel.output).toHaveBeenCalledWith("alice", "You drop 3x rusty knife.");
  });

  it("refuses to drop what isn't carried", () => {
    const alice = addPlayer(world, "alice", "cabin");
    dispatchCommand("drop rusty knife", world, "alice", channel);
    expect(channel.output).toHaveBeenCalledWith("alice", "You aren't carrying a rusty knife.");
  });

  it("applies a cursed item's status effect the moment it's picked up", () => {
    const alice = addPlayer(world, "alice", "secret_vault");
    dispatchCommand("take ancient amulet", world, "alice", channel);
    expect(alice.statusEffects).toHaveLength(1);
    expect(alice.statusEffects[0]).toMatchObject({ attribute: "luck", amount: -10 });
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("cold shiver"));
  });

  it("applies a permanent-boost item's attribute increase once, but not on a repeat pickup", () => {
    const alice = addPlayer(world, "alice", "high_gallery");
    const before = alice.attributes.strength;

    dispatchCommand("take strength tonic", world, "alice", channel);
    expect(alice.attributes.strength).toBe(before + 15);
    expect(alice.consumedPermanentBoosts).toEqual(["strength_tonic"]);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("changed you permanently"));

    dispatchCommand("drop strength tonic", world, "alice", channel);
    dispatchCommand("take strength tonic", world, "alice", channel);
    expect(alice.attributes.strength).toBe(before + 15);
    expect(alice.consumedPermanentBoosts).toEqual(["strength_tonic"]);
  });
});
