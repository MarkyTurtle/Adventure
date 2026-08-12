import { afterEach, describe, expect, it, vi } from "vitest";
import { ItemStack } from "@adventure/shared";
import { getAccount, saveCharacter } from "../../persistence/db";
import { authenticate } from "../../session/auth";
import { OutputChannel } from "../channel";
import { createCharacterSheet } from "../character";
import { START_ROOM_ID } from "../rooms";
import { World } from "../world";
import { dispatchCommand } from "./index";

// Each test uses its own usernames: the in-memory DB (see vitest.config.ts) is shared across
// tests within this file, same as session/auth.test.ts.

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

function addPlayer(world: World, username: string, location: string, inventory: ItemStack[] = [], isAdmin = false) {
  const sheet = createCharacterSheet(username);
  sheet.location = location;
  sheet.inventory = inventory;
  world.players.set(username, { sheet, socketId: `socket-${username}`, isAdmin });
  return sheet;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("reset", () => {
  it("refuses a non-admin", () => {
    const world = new World();
    const channel = fakeChannel();
    addPlayer(world, "rando", "clearing");

    dispatchCommand("reset rando", world, "rando", channel);
    expect(channel.output).toHaveBeenCalledWith("rando", expect.stringMatching(/don't have permission/i));
  });

  it("requires a target username", () => {
    const world = new World();
    const channel = fakeChannel();
    addPlayer(world, "admin", "clearing", [], true);

    dispatchCommand("reset", world, "admin", channel);
    expect(channel.output).toHaveBeenCalledWith("admin", expect.stringMatching(/reset who/i));
  });

  it("rejects an unknown account", () => {
    const world = new World();
    const channel = fakeChannel();
    addPlayer(world, "admin", "clearing", [], true);

    dispatchCommand("reset nosuchplayer", world, "admin", channel);
    expect(channel.output).toHaveBeenCalledWith("admin", expect.stringMatching(/no account named/i));
  });

  it("wipes a connected player's sheet, sends them to the start room, and notifies both parties", () => {
    const world = new World();
    const channel = fakeChannel();
    authenticate("livetarget", "hunter2"); // seed the account row so getAccount() finds it
    addPlayer(world, "admin", "clearing", [], true);
    const target = addPlayer(world, "livetarget", "treasure_vault", [{ itemId: "golden_idol", quantity: 1 }]);
    target.skills.searching = 5;

    dispatchCommand("reset livetarget", world, "admin", channel);

    // reset() swaps in a whole new sheet object on the session, so re-read via the world rather
    // than the stale `target` reference.
    const resetSheet = world.getSession("livetarget").sheet;
    expect(resetSheet.location).toBe(START_ROOM_ID);
    expect(resetSheet.inventory).toEqual([]);
    expect(resetSheet.skills.searching).toBe(0);

    expect(channel.moveRoom).toHaveBeenCalledWith("livetarget", "treasure_vault", START_ROOM_ID);
    expect(channel.sendState).toHaveBeenCalledWith("livetarget");
    expect(channel.sendSheet).toHaveBeenCalledWith("livetarget");
    expect(channel.output).toHaveBeenCalledWith("livetarget", expect.stringMatching(/resets your progress/i));
    expect(channel.output).toHaveBeenCalledWith("admin", expect.stringMatching(/progress has been reset/i));

    // Persisted too, not just the in-memory sheet.
    expect(getAccount("livetarget")?.sheet.location).toBe(START_ROOM_ID);
  });

  it("resets a stored account even when the player isn't currently connected", () => {
    const world = new World();
    const channel = fakeChannel();
    authenticate("offlinetarget", "hunter2");
    const stored = getAccount("offlinetarget")!.sheet;
    stored.location = "treasure_vault";
    stored.inventory = [{ itemId: "golden_idol", quantity: 1 }];
    saveCharacter(stored);
    addPlayer(world, "admin", "clearing", [], true);

    dispatchCommand("reset offlinetarget", world, "admin", channel);

    const reset = getAccount("offlinetarget")!.sheet;
    expect(reset.location).toBe(START_ROOM_ID);
    expect(reset.inventory).toEqual([]);
    expect(channel.output).toHaveBeenCalledWith("admin", expect.stringMatching(/progress has been reset/i));
  });
});
