import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

afterEach(() => {
  vi.restoreAllMocks();
});

describe("attack", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("damages the target on a hit", () => {
    const alice = addPlayer(world, "alice", "clearing");
    const bob = addPlayer(world, "bob", "clearing");
    const startingHealth = bob.health;

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed hit, minimum damage roll
    dispatchCommand("attack bob", world, "alice", channel);

    expect(bob.health).toBeLessThan(startingHealth);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringMatching(/you hit bob for \d+ damage/i));
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringMatching(/hits you for \d+ damage/i));
  });

  it("does no damage on a miss", () => {
    const alice = addPlayer(world, "alice", "clearing");
    const bob = addPlayer(world, "bob", "clearing");
    const startingHealth = bob.health;

    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed miss
    dispatchCommand("attack bob", world, "alice", channel);

    expect(bob.health).toBe(startingHealth);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringMatching(/dodge/i));
  });

  it("respawns the target at the start room once health reaches zero", () => {
    const alice = addPlayer(world, "alice", "clearing");
    const bob = addPlayer(world, "bob", "clearing");
    bob.health = 1;

    vi.spyOn(Math, "random").mockReturnValue(0); // guaranteed hit
    dispatchCommand("attack bob", world, "alice", channel);

    expect(bob.health).toBe(bob.maxHealth);
    expect(bob.location).toBe("clearing"); // clearing is already the start room
    expect(channel.moveRoom).toHaveBeenCalledWith("bob", "clearing", "clearing");
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("defeated"));
  });

  it("refuses to attack yourself", () => {
    const alice = addPlayer(world, "alice", "clearing");
    dispatchCommand("attack alice", world, "alice", channel);
    expect(alice.health).toBe(alice.maxHealth);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("can't attack yourself"));
  });

  it("refuses when the target isn't in the room", () => {
    addPlayer(world, "alice", "clearing");
    dispatchCommand("attack bob", world, "alice", channel);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("don't see bob"));
  });
});

describe("heal", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("heals yourself when no target is given", () => {
    const alice = addPlayer(world, "alice", "clearing");
    alice.health = alice.maxHealth - 20;

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("heal", world, "alice", channel);

    expect(alice.health).toBeGreaterThan(alice.maxHealth - 20);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringMatching(/recover \d+ health/i));
  });

  it("heals another player and notifies them", () => {
    const alice = addPlayer(world, "alice", "clearing");
    const bob = addPlayer(world, "bob", "clearing");
    bob.health = bob.maxHealth - 20;

    vi.spyOn(Math, "random").mockReturnValue(0); // near-guaranteed success
    dispatchCommand("heal bob", world, "alice", channel);

    expect(bob.health).toBeGreaterThan(bob.maxHealth - 20);
    expect(channel.output).toHaveBeenCalledWith("bob", expect.stringMatching(/tends to your wounds/i));
  });

  it("does nothing on a failed check", () => {
    const alice = addPlayer(world, "alice", "clearing");
    alice.health = alice.maxHealth - 20;

    vi.spyOn(Math, "random").mockReturnValue(0.99); // near-guaranteed failure
    dispatchCommand("heal", world, "alice", channel);

    expect(alice.health).toBe(alice.maxHealth - 20);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringMatching(/nothing seems to help/i));
  });

  it("refuses when already at full health", () => {
    const alice = addPlayer(world, "alice", "clearing");
    dispatchCommand("heal", world, "alice", channel);
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("already at full health"));
  });
});
