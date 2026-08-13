import { maybeImproveAttribute } from "../character";
import { START_ROOM_ID } from "../rooms";
import { maybeImproveSkill, onImprovementCooldown, skillCheck, startImprovementCooldown } from "../skills";
import { effectiveAttribute } from "../statusEffects";
import { resolveRoommate } from "./targeting";
import { CommandContext } from "./types";

const MIN_DAMAGE = 1;

export function handleAttack(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  const targetName = args.trim();
  if (!targetName) {
    channel.output(username, "Attack whom?");
    return;
  }
  if (targetName.toLowerCase() === username.toLowerCase()) {
    channel.output(username, "You can't attack yourself.");
    return;
  }

  const target = resolveRoommate(ctx, targetName);
  if (!target) return;

  const session = world.getSession(username);
  const targetSession = world.getSession(target);
  const roomId = session.sheet.location;

  const hit = skillCheck(effectiveAttribute(session.sheet, "strength"), session.sheet.skills.attack);

  const attackCooldownKey = `attack:${target}`;
  const attackerOnCooldown = onImprovementCooldown(session.sheet.skillCooldowns, attackCooldownKey);
  const attackImproved = !attackerOnCooldown && maybeImproveSkill(session.sheet.skills, "attack", hit);
  const strengthImproved = !attackerOnCooldown && maybeImproveAttribute(session.sheet.attributes, "strength", hit);
  if (attackImproved || strengthImproved) startImprovementCooldown(session.sheet.skillCooldowns, attackCooldownKey);

  const defendCooldownKey = `defend:${username}`;
  const defenderOnCooldown = onImprovementCooldown(targetSession.sheet.skillCooldowns, defendCooldownKey);
  const defenseImproved = !defenderOnCooldown && maybeImproveSkill(targetSession.sheet.skills, "defense", !hit);
  const constitutionImproved =
    !defenderOnCooldown && maybeImproveAttribute(targetSession.sheet.attributes, "constitution", !hit);
  if (defenseImproved || constitutionImproved) {
    startImprovementCooldown(targetSession.sheet.skillCooldowns, defendCooldownKey);
  }

  channel.broadcast(roomId, `${username} attacks ${target}.`, username);

  if (!hit) {
    channel.output(username, `You swing at ${target} but they dodge out of the way.`);
    channel.output(target, `${username} attacks you, but you dodge out of the way.`);
  } else {
    const rawDamage = 3 + Math.floor(Math.random() * 6) + Math.floor(session.sheet.skills.attack / 20);
    const mitigation =
      Math.floor(effectiveAttribute(targetSession.sheet, "constitution") / 15) +
      Math.floor(targetSession.sheet.skills.defense / 10);
    const damage = Math.max(MIN_DAMAGE, rawDamage - mitigation);
    targetSession.sheet.health = Math.max(0, targetSession.sheet.health - damage);

    channel.output(username, `You hit ${target} for ${damage} damage!`);
    channel.output(target, `${username} hits you for ${damage} damage!`);
    channel.sendSheet(target);

    if (targetSession.sheet.health <= 0) {
      channel.output(username, `${target} collapses, defeated!`);
      respawnAfterDefeat(ctx, target);
    }
  }

  if (attackImproved) {
    channel.output(username, `(Your attack improves to ${session.sheet.skills.attack}.)`);
  }
  if (strengthImproved) {
    channel.output(username, `(Your strength improves to ${session.sheet.attributes.strength}.)`);
  }
  if (attackImproved || strengthImproved) channel.sendSheet(username);

  if (defenseImproved) {
    channel.output(target, `(Your defense improves to ${targetSession.sheet.skills.defense}.)`);
  }
  if (constitutionImproved) {
    channel.output(target, `(Your constitution improves to ${targetSession.sheet.attributes.constitution}.)`);
  }
  if (defenseImproved || constitutionImproved) channel.sendSheet(target);
}

/** Defeat isn't permanent: health and status effects reset and the player is sent back to the
 * start room, same shape as the admin `reset` respawn but without touching skills/inventory. */
function respawnAfterDefeat(ctx: CommandContext, target: string): void {
  const { world, channel } = ctx;
  const targetSession = world.getSession(target);
  const fromRoomId = targetSession.sheet.location;

  targetSession.sheet.health = targetSession.sheet.maxHealth;
  targetSession.sheet.statusEffects = [];
  targetSession.sheet.location = START_ROOM_ID;

  channel.output(target, "Everything goes dark. You wake up back where you started, wounds mended.");
  channel.broadcast(fromRoomId, `${target} collapses and is gone.`, target);
  channel.moveRoom(target, fromRoomId, START_ROOM_ID);
  channel.broadcast(START_ROOM_ID, `${target} stumbles in, dazed.`, target);
  channel.sendState(target);
  channel.sendSheet(target);
}

export function handleHeal(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  const targetName = args.trim();

  const target =
    !targetName || targetName.toLowerCase() === username.toLowerCase() ? username : resolveRoommate(ctx, targetName);
  if (!target) return;

  const session = world.getSession(username);
  const targetSession = world.getSession(target);
  const self = target === username;

  if (targetSession.sheet.health >= targetSession.sheet.maxHealth) {
    channel.output(username, self ? "You're already at full health." : `${target} is already at full health.`);
    return;
  }

  const succeeded = skillCheck(effectiveAttribute(session.sheet, "intelligence"), session.sheet.skills.healing);
  const cooldownKey = `heal:${target}`;
  const onCooldown = onImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);
  const improved = !onCooldown && maybeImproveSkill(session.sheet.skills, "healing", succeeded);
  const intelligenceImproved =
    !onCooldown && maybeImproveAttribute(session.sheet.attributes, "intelligence", succeeded);
  if (improved || intelligenceImproved) startImprovementCooldown(session.sheet.skillCooldowns, cooldownKey);

  if (!succeeded) {
    channel.output(
      username,
      self
        ? "You try to tend to your wounds, but nothing seems to help."
        : `You try to tend to ${target}'s wounds, but nothing seems to help.`,
    );
  } else {
    const amount =
      5 + Math.floor(session.sheet.skills.healing / 10) + Math.floor(effectiveAttribute(session.sheet, "intelligence") / 15);
    targetSession.sheet.health = Math.min(targetSession.sheet.maxHealth, targetSession.sheet.health + amount);

    if (self) {
      channel.output(username, `You tend to your wounds and recover ${amount} health.`);
    } else {
      channel.output(username, `You tend to ${target}'s wounds, healing them for ${amount}.`);
      channel.output(target, `${username} tends to your wounds, healing you for ${amount}.`);
    }
    channel.sendSheet(target);
  }

  if (improved) {
    channel.output(username, `(Your healing improves to ${session.sheet.skills.healing}.)`);
  }
  if (intelligenceImproved) {
    channel.output(username, `(Your intelligence improves to ${session.sheet.attributes.intelligence}.)`);
  }
  if (improved || intelligenceImproved) channel.sendSheet(username);
}
