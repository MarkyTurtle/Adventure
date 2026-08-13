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

describe("movement", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("moves a player through an open exit, by full word, abbreviation, or 'go <dir>'", () => {
    const sheet = addPlayer(world, "alice", "clearing");

    dispatchCommand("north", world, "alice", channel);
    expect(sheet.location).toBe("cabin");

    dispatchCommand("s", world, "alice", channel);
    expect(sheet.location).toBe("clearing");

    dispatchCommand("go down", world, "alice", channel);
    expect(sheet.location).toBe("sinkhole");
  });

  it("refuses to move through a direction with no exit", () => {
    const sheet = addPlayer(world, "alice", "clearing");
    dispatchCommand("east", world, "alice", channel);
    expect(sheet.location).toBe("clearing");
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringMatching(/can't go east/));
  });

  it("blocks a locked exit until the required item is carried, then unlocks it globally", () => {
    const alice = addPlayer(world, "alice", "locked_door_area");
    dispatchCommand("east", world, "alice", channel);
    expect(alice.location).toBe("locked_door_area");
    expect(world.unlockedExits.has("locked_door_area:east")).toBe(false);

    alice.inventory.push({ itemId: "brass_key", quantity: 1 });
    dispatchCommand("east", world, "alice", channel);
    expect(alice.location).toBe("treasure_vault");
    expect(world.unlockedExits.has("locked_door_area:east")).toBe(true);

    // A second player without the key can now pass, since the unlock is global.
    const bob = addPlayer(world, "bob", "locked_door_area");
    dispatchCommand("east", world, "bob", channel);
    expect(bob.location).toBe("treasure_vault");
  });

  it("gates an exit behind a skill check and only advances on success", () => {
    const alice = addPlayer(world, "alice", "dusty_hall");
    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed failure
    dispatchCommand("north", world, "alice", channel);
    expect(alice.location).toBe("dusty_hall");

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("north", world, "alice", channel);
    expect(alice.location).toBe("cliff_ledge");
  });

  it("stops granting skill/attribute XP from the same exit once on cooldown, but keeps letting the player pass", () => {
    const alice = addPlayer(world, "alice", "dusty_hall");
    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success and improvement

    dispatchCommand("north", world, "alice", channel); // dusty_hall -> cliff_ledge
    expect(alice.location).toBe("cliff_ledge");
    expect(alice.skills.climbing).toBe(1);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("climbing improves"));

    vi.mocked(channel.output).mockClear();
    dispatchCommand("south", world, "alice", channel); // cliff_ledge -> dusty_hall (ungated)
    dispatchCommand("north", world, "alice", channel); // same exit again, still within cooldown

    expect(alice.location).toBe("cliff_ledge");
    expect(alice.skills.climbing).toBe(1); // unchanged
    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.stringContaining("climbing improves"));
    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.stringContaining("strength improves"));
  });

  it("describes whoever is already in the room you arrive in", () => {
    addPlayer(world, "alice", "clearing");
    addPlayer(world, "bob", "cabin");

    dispatchCommand("north", world, "alice", channel); // clearing -> cabin

    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("bob looks like"));
  });
});
