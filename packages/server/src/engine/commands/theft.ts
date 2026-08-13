import { formatStackLabel } from "@adventure/shared";
import { maybeImproveAttribute } from "../character";
import { addStack, removeStack, stackQuantity } from "../inventory";
import { maybeImproveSkill, onImprovementCooldown, skillCheck, startImprovementCooldown } from "../skills";
import { applyPermanentBoost, applyPickupEffect, effectiveAttribute } from "../statusEffects";
import { resolveRoommate } from "./targeting";
import { CommandContext } from "./types";

const STEAL_PATTERN = /^(.+?)\s+from\s+(.+)$/;
const PLANT_PATTERN = /^(.+?)\s+(?:on|to)\s+(.+)$/;

function requireLit(ctx: CommandContext): boolean {
  const { world, username, channel } = ctx;
  const roomId = world.getSession(username).sheet.location;
  if (world.getRoom(roomId).dark && !world.hasLight(username)) {
    channel.output(username, "It's too dark to try anything like that in here.");
    return false;
  }
  return true;
}

export function handleSteal(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;

  const match = args.match(STEAL_PATTERN);
  if (!match) {
    channel.output(username, "Steal what from whom? Try 'steal <item> from <player>'.");
    return;
  }
  const [, itemName, targetName] = match;

  if (!requireLit(ctx)) return;

  if (targetName.toLowerCase() === username.toLowerCase()) {
    channel.output(username, "You can't steal from yourself.");
    return;
  }

  const target = resolveRoommate(ctx, targetName);
  if (!target) return;

  const session = world.getSession(username);
  const targetSession = world.getSession(target);
  const itemId = world.findItemIdByName(itemName);
  const carried = itemId ? stackQuantity(targetSession.sheet.inventory, itemId) : 0;
  if (!itemId || carried === 0) {
    channel.output(username, `${target} doesn't seem to be carrying a ${itemName}.`);
    return;
  }

  const item = world.getItem(itemId);
  const succeeded = skillCheck(effectiveAttribute(session.sheet, "agility"), session.sheet.skills.theft);
  const cooldownKey = `steal:${target}:${itemId}`;
  const onCooldown = onImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
  const improved = !onCooldown && maybeImproveSkill(session.sheet.skills, "theft", succeeded);
  const agilityImproved = !onCooldown && maybeImproveAttribute(session.sheet.attributes, "agility", succeeded);
  if (improved || agilityImproved) startImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);

  if (succeeded) {
    removeStack(targetSession.sheet.inventory, itemId, 1);
    addStack(session.sheet.inventory, itemId, 1);
    const effectMessage = applyPickupEffect(session.sheet, item);
    const boostMessage = applyPermanentBoost(session.sheet, item);
    channel.output(
      username,
      `With a moment's distraction, you lift ${formatStackLabel(item, 1)} from ${target} without them noticing.`,
    );
    if (effectMessage) channel.output(username, effectMessage);
    if (boostMessage) channel.output(username, boostMessage);
    channel.sendSheet(target);
  } else {
    channel.output(username, `You reach for ${target}'s ${item.name}, but they catch you in the act and pull away.`);
    channel.output(target, `${username} tries to steal your ${item.name}, but you catch them in the act!`);
  }

  if (succeeded || improved || agilityImproved) channel.sendSheet(username);
  if (improved) {
    channel.output(username, `(Your theft improves to ${session.sheet.skills.theft}.)`);
  }
  if (agilityImproved) {
    channel.output(username, `(Your agility improves to ${session.sheet.attributes.agility}.)`);
  }
}

/** The inverse of stealing: covertly slips an item you're carrying into someone else's
 * belongings. The item itself decides whether that's a favor or a trap — the mechanic doesn't
 * care, it just needs to go unnoticed. */
export function handlePlant(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;

  const match = args.match(PLANT_PATTERN);
  if (!match) {
    channel.output(username, "Plant what on whom? Try 'plant <item> on <player>'.");
    return;
  }
  const [, itemName, targetName] = match;

  if (!requireLit(ctx)) return;

  if (targetName.toLowerCase() === username.toLowerCase()) {
    channel.output(username, "That would be pointless — it's already yours.");
    return;
  }

  const target = resolveRoommate(ctx, targetName);
  if (!target) return;

  const session = world.getSession(username);
  const targetSession = world.getSession(target);
  const itemId = world.findItemIdByName(itemName);
  const carried = itemId ? stackQuantity(session.sheet.inventory, itemId) : 0;
  if (!itemId || carried === 0) {
    channel.output(username, `You aren't carrying a ${itemName}.`);
    return;
  }

  const item = world.getItem(itemId);
  const succeeded = skillCheck(effectiveAttribute(session.sheet, "agility"), session.sheet.skills.theft);
  const cooldownKey = `plant:${target}:${itemId}`;
  const onCooldown = onImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
  const improved = !onCooldown && maybeImproveSkill(session.sheet.skills, "theft", succeeded);
  const agilityImproved = !onCooldown && maybeImproveAttribute(session.sheet.attributes, "agility", succeeded);
  if (improved || agilityImproved) startImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);

  if (succeeded) {
    removeStack(session.sheet.inventory, itemId, 1);
    addStack(targetSession.sheet.inventory, itemId, 1);
    const effectMessage = applyPickupEffect(targetSession.sheet, item, false);
    const boostMessage = applyPermanentBoost(targetSession.sheet, item);
    channel.output(
      username,
      `With a moment's distraction, you slip ${formatStackLabel(item, 1)} into ${target}'s belongings without them noticing.`,
    );
    if (effectMessage) channel.output(target, effectMessage);
    if (boostMessage) channel.output(target, boostMessage);
    channel.sendSheet(target);
  } else {
    channel.output(
      username,
      `You try to slip ${item.name} in with ${target}'s things, but they notice and hand it straight back.`,
    );
    channel.output(target, `${username} tries to slip something into your belongings, but you notice and hand it back!`);
  }

  if (succeeded || improved || agilityImproved) channel.sendSheet(username);
  if (improved) {
    channel.output(username, `(Your theft improves to ${session.sheet.skills.theft}.)`);
  }
  if (agilityImproved) {
    channel.output(username, `(Your agility improves to ${session.sheet.attributes.agility}.)`);
  }
}
