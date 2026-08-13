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

describe("steal", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("silently transfers the item on a successful check, without telling the target", () => {
    const alice = addPlayer(world, "alice", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    const bob = addPlayer(world, "bob", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("steal silver coin from alice", world, "bob", channel);

    expect(bob.inventory).toContainEqual({ itemId: "silver_coin", quantity: 1 });
    expect(alice.inventory).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("without them noticing"));
    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.anything());
  });

  it("leaves the item in place and warns the target when caught", () => {
    const alice = addPlayer(world, "alice", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    const bob = addPlayer(world, "bob", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed failure
    dispatchCommand("steal silver coin from alice", world, "bob", channel);

    expect(alice.inventory).toEqual([{ itemId: "silver_coin", quantity: 1 }]);
    expect(bob.inventory).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("catch you in the act"));
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("catch them in the act"));
  });

  it("refuses to steal from yourself", () => {
    const bob = addPlayer(world, "bob", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    dispatchCommand("steal silver coin from bob", world, "bob", channel);
    expect(bob.inventory).toEqual([{ itemId: "silver_coin", quantity: 1 }]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("can't steal from yourself"));
  });

  it("refuses when the target isn't carrying that item", () => {
    addPlayer(world, "alice", "clearing");
    addPlayer(world, "bob", "clearing");
    dispatchCommand("steal silver coin from alice", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("doesn't seem to be carrying"));
  });

  it("refuses when the target isn't in the room", () => {
    addPlayer(world, "bob", "clearing");
    dispatchCommand("steal silver coin from alice", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("don't see alice"));
  });

  it("asks for usage when the command is malformed", () => {
    addPlayer(world, "bob", "clearing");
    dispatchCommand("steal silver coin", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("Steal what from whom"));
  });

  it("applies a stolen cursed item's effect to the thief, naming the item", () => {
    const alice = addPlayer(world, "alice", "clearing", [{ itemId: "ancient_amulet", quantity: 1 }]);
    const bob = addPlayer(world, "bob", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("steal ancient amulet from alice", world, "bob", channel);

    expect(bob.statusEffects).toHaveLength(1);
    expect(bob.statusEffects[0]).toMatchObject({ attribute: "luck", amount: -10 });
    expect(alice.statusEffects).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("ancient amulet"));
  });
});

describe("plant", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("silently transfers the item on a successful check, without telling the target", () => {
    const bob = addPlayer(world, "bob", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    const alice = addPlayer(world, "alice", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("plant silver coin on alice", world, "bob", channel);

    expect(alice.inventory).toContainEqual({ itemId: "silver_coin", quantity: 1 });
    expect(bob.inventory).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("without them noticing"));
    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.anything());
  });

  it("accepts 'slip <item> to <player>' phrasing", () => {
    const bob = addPlayer(world, "bob", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    const alice = addPlayer(world, "alice", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("slip silver coin to alice", world, "bob", channel);

    expect(alice.inventory).toContainEqual({ itemId: "silver_coin", quantity: 1 });
    expect(bob.inventory).toEqual([]);
  });

  it("leaves the item in place and warns the target when caught", () => {
    const bob = addPlayer(world, "bob", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    const alice = addPlayer(world, "alice", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed failure
    dispatchCommand("plant silver coin on alice", world, "bob", channel);

    expect(bob.inventory).toEqual([{ itemId: "silver_coin", quantity: 1 }]);
    expect(alice.inventory).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("hand it straight back"));
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("hand it back"));
  });

  it("refuses to plant on yourself", () => {
    const bob = addPlayer(world, "bob", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    dispatchCommand("plant silver coin on bob", world, "bob", channel);
    expect(bob.inventory).toEqual([{ itemId: "silver_coin", quantity: 1 }]);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("already yours"));
  });

  it("refuses when you aren't carrying that item", () => {
    addPlayer(world, "bob", "clearing");
    addPlayer(world, "alice", "clearing");
    dispatchCommand("plant silver coin on alice", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("aren't carrying"));
  });

  it("refuses when the target isn't in the room", () => {
    addPlayer(world, "bob", "clearing", [{ itemId: "silver_coin", quantity: 1 }]);
    dispatchCommand("plant silver coin on alice", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("don't see alice"));
  });

  it("asks for usage when the command is malformed", () => {
    addPlayer(world, "bob", "clearing");
    dispatchCommand("plant silver coin", world, "bob", channel);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringContaining("Plant what on whom"));
  });

  it("applies a planted cursed item's effect to the target without naming the item", () => {
    const bob = addPlayer(world, "bob", "clearing", [{ itemId: "ancient_amulet", quantity: 1 }]);
    const alice = addPlayer(world, "alice", "clearing");

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("plant ancient amulet on alice", world, "bob", channel);

    expect(alice.statusEffects).toHaveLength(1);
    expect(alice.statusEffects[0]).toMatchObject({ attribute: "luck", amount: -10 });
    expect(bob.statusEffects).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("wave of weakness"));
    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.stringContaining("ancient amulet"));
  });
});
