import { getAccount, saveCharacter, setAdminFlag } from "../../persistence/db";
import { createCharacterSheet } from "../character";
import { START_ROOM_ID } from "../rooms";
import { CommandContext } from "./types";

function requireAdmin(ctx: CommandContext): boolean {
  const { world, username, channel } = ctx;
  if (!world.getSession(username).isAdmin) {
    channel.output(username, "You don't have permission to do that.");
    return false;
  }
  return true;
}

/** Clears a stuck "already connected elsewhere" session, e.g. after an unclean disconnect. */
export function handleKick(ctx: CommandContext): void {
  if (!requireAdmin(ctx)) return;
  const { username, args, channel } = ctx;

  const target = args.trim();
  if (!target) {
    channel.output(username, "Kick who? Usage: kick <username>");
    return;
  }
  if (target === username) {
    channel.output(username, "You can't kick yourself. Just disconnect normally.");
    return;
  }
  if (getAccount(target)?.isAdmin) {
    channel.output(username, "Admins can't be kicked.");
    return;
  }

  const wasConnected = channel.disconnectUser(target);
  channel.output(
    username,
    wasConnected ? `Disconnected ${target}. They can log back in now.` : `${target} isn't connected.`,
  );
}

export function handlePromote(ctx: CommandContext): void {
  if (!requireAdmin(ctx)) return;
  const { username, args, channel } = ctx;

  const target = args.trim();
  if (!target) {
    channel.output(username, "Promote who? Usage: promote <username>");
    return;
  }
  if (!getAccount(target)) {
    channel.output(username, `No account named "${target}".`);
    return;
  }

  setAdminFlag(target, true);
  channel.output(username, `${target} is now an admin (takes effect next login).`);
}

/** Wipes a player's attributes/skills/inventory/location back to a freshly rolled character.
 * Global puzzle state (unlocked exits, found hidden items) is untouched — see design notes on
 * `World` for why that state is intentionally shared across all players. */
export function handleReset(ctx: CommandContext): void {
  if (!requireAdmin(ctx)) return;
  const { world, username, args, channel } = ctx;

  const target = args.trim();
  if (!target) {
    channel.output(username, "Reset who? Usage: reset <username>");
    return;
  }
  if (!getAccount(target)) {
    channel.output(username, `No account named "${target}".`);
    return;
  }

  const freshSheet = createCharacterSheet(target);
  const session = world.players.get(target);

  if (session) {
    const fromRoomId = session.sheet.location;
    session.sheet = freshSheet;
    saveCharacter(session.sheet);

    channel.output(target, `${username} resets your progress. Everything fades and you wake up back at the start.`);
    channel.broadcast(fromRoomId, `${target} vanishes in a flash of light.`, target);
    channel.moveRoom(target, fromRoomId, START_ROOM_ID);
    channel.broadcast(START_ROOM_ID, `${target} appears, disoriented.`, target);
    channel.sendState(target);
    channel.sendSheet(target);
  } else {
    saveCharacter(freshSheet);
  }

  channel.output(username, `${target}'s progress has been reset.`);
}
