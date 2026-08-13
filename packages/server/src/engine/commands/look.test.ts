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

describe("look", () => {
  let world: World;
  let channel: OutputChannel;

  beforeEach(() => {
    world = new World();
    channel = fakeChannel();
  });

  it("describes every other player in the room, but not yourself", () => {
    addPlayer(world, "alice", "clearing");
    addPlayer(world, "bob", "clearing");
    addPlayer(world, "carol", "clearing");

    dispatchCommand("look", world, "alice", channel);

    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("bob looks like"));
    expect(channel.output).toHaveBeenCalledWith("alice", expect.stringContaining("carol looks like"));
    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.stringContaining("alice looks like"));
  });

  it("says nothing about roommates when alone", () => {
    addPlayer(world, "alice", "clearing");
    dispatchCommand("look", world, "alice", channel);
    expect(channel.output).not.toHaveBeenCalled();
  });

  it("suppresses roommate descriptions in a dark room without a light", () => {
    addPlayer(world, "alice", "tight_crack");
    addPlayer(world, "bob", "tight_crack");

    dispatchCommand("look", world, "alice", channel);

    expect(channel.output).not.toHaveBeenCalledWith("alice", expect.stringContaining("bob looks like"));
  });
});