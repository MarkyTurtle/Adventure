import { announceRoommates } from "./appraisal";
import { CommandContext } from "./types";

export function handleLook(ctx: CommandContext): void {
  const { channel, username } = ctx;
  channel.sendState(username);
  announceRoommates(ctx);
}
