import { MAGIC_WORD_EFFECTS } from "../puzzles";
import { maybeImproveSkill, skillCheck } from "../skills";
import { CommandContext } from "./types";

export function handleSay(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  if (!args) {
    channel.output(username, "Say what?");
    return;
  }

  const session = world.getSession(username);
  const roomId = session.sheet.location;

  channel.output(username, `You say: ${args}`);
  channel.broadcast(roomId, `${username} says: ${args}`, username);

  const magicWord = MAGIC_WORD_EFFECTS[roomId];
  if (!magicWord || magicWord.word !== args.trim().toLowerCase()) {
    return;
  }

  let succeeded = true;
  if (magicWord.requiresCheck) {
    const { attribute, skill } = magicWord.requiresCheck;
    succeeded = skillCheck(session.sheet.attributes[attribute], session.sheet.skills[skill]);
    const improved = maybeImproveSkill(session.sheet.skills, skill, succeeded);
    if (improved) {
      channel.output(username, `(Your ${skill} improves to ${session.sheet.skills[skill]}.)`);
      channel.sendSheet(username);
    }
  }

  if (!succeeded) {
    channel.output(username, magicWord.failText ?? "Nothing happens.");
    return;
  }

  channel.output(username, magicWord.successText);
  const destinationId = magicWord.destinationRoomId;
  session.sheet.location = destinationId;
  channel.broadcast(roomId, `${username} vanishes.`, username);
  channel.moveRoom(username, roomId, destinationId);
  channel.broadcast(destinationId, `${username} appears out of nowhere.`, username);
  channel.sendState(username);
}
