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
 * d100 roll-under check against attribute*10 + skill. Attributes (roughly 3-8) set a workable
 * base success rate on a character's first attempt; skill then climbs that rate toward
 * near-certainty with practice. Clamped to [5, 95] so there's always a small chance of either
 * outcome.
 */
export function skillCheck(attributeValue: number, skillValue: number): boolean {
  const threshold = Math.min(95, Math.max(5, attributeValue * 10 + skillValue));
  const roll = 1 + Math.floor(Math.random() * 100);
  return roll <= threshold;
}
