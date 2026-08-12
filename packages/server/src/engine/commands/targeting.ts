import { CommandContext } from "./types";

/** Resolves a target name to a connected username sharing the actor's room, case-insensitively.
 * Outputs the "not here" message itself on failure. */
export function resolveRoommate(ctx: CommandContext, targetName: string): string | undefined {
  const { world, username, channel } = ctx;
  const roomId = world.getSession(username).sheet.location;
  const target = world
    .playersInRoom(roomId, username)
    .find((name) => name.toLowerCase() === targetName.toLowerCase());
  if (!target) channel.output(username, `You don't see ${targetName} here.`);
  return target;
}
