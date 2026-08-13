import { formatStackLabel } from "@adventure/shared";
import { maybeImproveAttribute } from "../character";
import { SEARCHABLE_ROOMS } from "../puzzles";
import { checkThreshold, maybeImproveSkill, onImprovementCooldown, skillCheck, startImprovementCooldown } from "../skills";
import { effectiveAttribute } from "../statusEffects";
import { resolveRoommate } from "./targeting";
import { CommandContext } from "./types";

export function handleSearch(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  const session = world.getSession(username);
  const roomId = session.sheet.location;

  if (world.getRoom(roomId).dark && !world.hasLight(username)) {
    channel.output(username, "It's too dark to search in here.");
    return;
  }

  if (args) {
    handleSearchPlayer(ctx, args.trim());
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
  const cooldownKey = `search:${roomId}`;
  const onCooldown = onImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
  const skillImproved = !onCooldown && maybeImproveSkill(session.sheet.skills, searchable.skill, succeeded);
  const attributeImproved =
    !onCooldown && maybeImproveAttribute(session.sheet.attributes, searchable.attribute, succeeded);
  if (skillImproved || attributeImproved) startImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
  channel.output(username, succeeded ? searchable.successText : searchable.failText);
  if (skillImproved) {
    channel.output(username, `(Your ${searchable.skill} improves to ${session.sheet.skills[searchable.skill]}.)`);
  }
  if (attributeImproved) {
    channel.output(
      username,
      `(Your ${searchable.attribute} improves to ${session.sheet.attributes[searchable.attribute]}.)`,
    );
  }
  if (skillImproved || attributeImproved) channel.sendSheet(username);

  if (succeeded) {
    world.foundHiddenItems.add(searchable.itemId);
    world.addItemToRoom(roomId, searchable.itemId, 1);
    channel.broadcast(roomId, `${username} finds something.`, username);
    channel.sendState(username);
  }
}

/** Covertly sizes up another player's inventory. Whether you're noticed, and how valuable an
 * item has to be before you spot it, are both driven by perception/theft. */
function handleSearchPlayer(ctx: CommandContext, targetName: string): void {
  const { world, username, channel } = ctx;
  const session = world.getSession(username);

  const target = resolveRoommate(ctx, targetName);
  if (!target) return;

  const targetSheet = world.getSession(target).sheet;
  const perception = effectiveAttribute(session.sheet, "perception");
  const succeeded = skillCheck(perception, session.sheet.skills.theft);
  const cooldownKey = `search:${target}`;
  const onCooldown = onImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
  const improved = !onCooldown && maybeImproveSkill(session.sheet.skills, "theft", succeeded);
  const perceptionImproved = !onCooldown && maybeImproveAttribute(session.sheet.attributes, "perception", succeeded);
  if (improved || perceptionImproved) startImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);

  if (!succeeded) {
    channel.output(username, `You try to size up what ${target} is carrying, but they notice you looking.`);
    channel.output(target, `You notice ${username} eyeing your belongings.`);
  } else {
    const threshold = checkThreshold(perception, session.sheet.skills.theft);
    const visible = targetSheet.inventory.filter((stack) => (world.getItem(stack.itemId).value ?? 0) <= threshold);
    if (visible.length === 0) {
      channel.output(username, `You can't get a good look at anything ${target} is carrying.`);
    } else {
      const labels = visible.map((stack) => formatStackLabel(world.getItem(stack.itemId), stack.quantity));
      channel.output(username, `You size up ${target}: they're carrying ${labels.join(", ")}.`);
    }
  }

  if (improved) {
    channel.output(username, `(Your theft improves to ${session.sheet.skills.theft}.)`);
  }
  if (perceptionImproved) {
    channel.output(username, `(Your perception improves to ${session.sheet.attributes.perception}.)`);
  }
  if (improved || perceptionImproved) channel.sendSheet(username);
}
