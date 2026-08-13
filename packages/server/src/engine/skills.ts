import { Skills, SkillName } from "@adventure/shared";

const MAX_SKILL = 100;

/**
 * Learn-by-doing: using a skill has a chance to bump it by one point, win or lose (you learn
 * something even from a failed attempt, just less). The chance shrinks as the skill rises, so
 * early practice pays off fast and mastery is slow.
 */
export function maybeImproveSkill(skills: Skills, skill: SkillName, succeeded: boolean): boolean {
  const current = skills[skill];
  if (current >= MAX_SKILL) return false;
  const base = Math.max(0.05, (MAX_SKILL - current) / MAX_SKILL);
  const chance = succeeded ? base : base / 2;
  if (Math.random() < chance) {
    skills[skill] = current + 1;
    return true;
  }
  return false;
}

/**
 * Success threshold for a d100 roll-under check: attribute + skill/2, clamped to [5, 95] so
 * there's always a small chance of either outcome. Exposed separately from `skillCheck` so
 * callers that need a graded outcome (not just pass/fail) — e.g. how much a theft attempt
 * notices — can reuse the same scale.
 */
export function checkThreshold(attributeValue: number, skillValue: number): number {
  return Math.min(95, Math.max(5, Math.round(attributeValue + skillValue / 2)));
}

/**
 * d100 roll-under check against attribute + skill/2. Attributes (0-100, rolled 5-25 at
 * creation) set a workable base success rate on a character's first attempt; skill then climbs
 * that rate toward near-certainty with practice. Clamped to [5, 95] so there's always a small
 * chance of either outcome.
 */
export function skillCheck(attributeValue: number, skillValue: number): boolean {
  const threshold = checkThreshold(attributeValue, skillValue);
  const roll = 1 + Math.floor(Math.random() * 100);
  return roll <= threshold;
}

/** How long a specific action+context stops granting skill/attribute XP after it last actually
 * granted some — see `onImprovementCooldown`/`startImprovementCooldown`. */
export const IMPROVEMENT_COOLDOWN_MS = 60 * 60_000;

/** True if `contextKey` (e.g. a specific exit, target player, or room — however the caller
 * scopes "same action against the same environment/object") is still cooling down from a
 * previous skill/attribute improvement, and so shouldn't be offered another improvement chance
 * right now. The action itself (the `skillCheck` outcome) is unaffected — only whether it can
 * teach the character anything new. */
export function onImprovementCooldown(cooldowns: Record<string, number>, contextKey: string): boolean {
  const until = cooldowns[contextKey];
  return until !== undefined && until > Date.now();
}

/** Starts (or refreshes) `contextKey`'s cooldown window — call this once, after confirming an
 * actual skill or attribute improvement happened for that context. */
export function startImprovementCooldown(cooldowns: Record<string, number>, contextKey: string): void {
  cooldowns[contextKey] = Date.now() + IMPROVEMENT_COOLDOWN_MS;
}
