import { SEARCHABLE_ROOMS } from "../puzzles";
import { maybeImproveSkill, skillCheck } from "../skills";
import { CommandContext } from "./types";

export function handleSearch(ctx: CommandContext): void {
  const { world, username, channel } = ctx;
  const session = world.getSession(username);
  const roomId = session.sheet.location;

  if (world.getRoom(roomId).dark && !world.hasLight(username)) {
    channel.output(username, "It's too dark to search in here.");
    return;
  }

  const searchable = SEARCHABLE_ROOMS[roomId];
  if (!searchable || world.foundHiddenItems.has(searchable.itemId)) {
    channel.output(username, "You don't find anything you haven't already found.");
    return;
  }

  const succeeded = skillCheck(
    session.sheet.attributes[searchable.attribute],
    session.sheet.skills[searchable.skill],
  );
  const improved = maybeImproveSkill(session.sheet.skills, searchable.skill, succeeded);
  channel.output(username, succeeded ? searchable.successText : searchable.failText);
  if (improved) {
    channel.output(username, `(Your ${searchable.skill} improves to ${session.sheet.skills[searchable.skill]}.)`);
    channel.sendSheet(username);
  }

  if (succeeded) {
    world.foundHiddenItems.add(searchable.itemId);
    world.addItemToRoom(roomId, searchable.itemId, 1);
    channel.broadcast(roomId, `${username} finds something.`, username);
    channel.sendState(username);
  }
}
