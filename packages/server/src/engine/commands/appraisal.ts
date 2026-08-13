import { appraisePlayer } from "../appraisal";
import { CommandContext } from "./types";

/** Emits a short physical read (see `appraisePlayer`) of every other player in the acting
 * player's current room. Called after look and after arriving in a room, so roommates are
 * described automatically with no separate command needed. Suppressed in the dark, same as
 * search — you can't size someone up you can't see. */
export function announceRoommates(ctx: CommandContext): void {
  const { world, username, channel } = ctx;
  const session = world.getSession(username);
  const roomId = session.sheet.location;

  if (world.getRoom(roomId).dark && !world.hasLight(username)) return;

  for (const other of world.playersInRoom(roomId, username)) {
    const target = world.getSession(other).sheet;
    channel.output(username, appraisePlayer(session.sheet, target));
  }
}