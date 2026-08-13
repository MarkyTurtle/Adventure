import { Direction, DIRECTIONS, DIRECTION_ABBREVIATIONS } from "@adventure/shared";
import { maybeImproveAttribute } from "../character";
import { hasItem } from "../inventory";
import { EXIT_GATES, LOCKED_EXITS } from "../puzzles";
import { maybeImproveSkill, onImprovementCooldown, skillCheck, startImprovementCooldown } from "../skills";
import { announceRoommates } from "./appraisal";
import { CommandContext } from "./types";

export function resolveDirection(word: string): Direction | undefined {
  if ((DIRECTIONS as string[]).includes(word)) return word as Direction;
  return DIRECTION_ABBREVIATIONS[word];
}

export function handleMove(ctx: CommandContext, direction: Direction): void {
  const { world, username, channel } = ctx;
  const session = world.getSession(username);
  const fromRoomId = session.sheet.location;
  const room = world.getRoom(fromRoomId);
  const destinationId = room.exits[direction];

  if (!destinationId) {
    channel.output(username, `You can't go ${direction} from here.`);
    return;
  }

  const exitKey = `${fromRoomId}:${direction}`;

  const lock = LOCKED_EXITS[exitKey];
  if (lock && !world.unlockedExits.has(exitKey)) {
    if (hasItem(session.sheet.inventory, lock.requiredItemId)) {
      world.unlockedExits.add(exitKey);
      channel.output(username, lock.unlockedText);
      channel.broadcast(fromRoomId, `${username} unlocks the way ${direction}.`, username);
    } else {
      channel.output(username, lock.lockedText);
      return;
    }
  }

  const gate = EXIT_GATES[exitKey];
  if (gate) {
    const succeeded = skillCheck(session.sheet.attributes[gate.attribute], session.sheet.skills[gate.skill]);
    const cooldownKey = `move:${exitKey}`;
    const onCooldown = onImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
    const skillImproved = !onCooldown && maybeImproveSkill(session.sheet.skills, gate.skill, succeeded);
    const attributeImproved = !onCooldown && maybeImproveAttribute(session.sheet.attributes, gate.attribute, succeeded);
    if (skillImproved || attributeImproved) startImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
    channel.output(username, succeeded ? gate.successText : gate.failText);
    if (skillImproved) {
      channel.output(username, `(Your ${gate.skill} improves to ${session.sheet.skills[gate.skill]}.)`);
    }
    if (attributeImproved) {
      channel.output(username, `(Your ${gate.attribute} improves to ${session.sheet.attributes[gate.attribute]}.)`);
    }
    if (skillImproved || attributeImproved) channel.sendSheet(username);
    if (!succeeded) return;
  }

  session.sheet.location = destinationId;
  channel.broadcast(fromRoomId, `${username} leaves to the ${direction}.`, username);
  channel.moveRoom(username, fromRoomId, destinationId);
  channel.broadcast(destinationId, `${username} arrives.`, username);
  channel.sendState(username);
  announceRoommates(ctx);
}
