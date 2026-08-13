import { AttributeName, ATTRIBUTE_NAMES, Attributes, CharacterSheet, SKILL_NAMES, Skills } from "@adventure/shared";
import { START_ROOM_ID } from "./rooms";

const ATTRIBUTE_MIN = 5;
const ATTRIBUTE_MAX = 25;
// Fixed budget spread across all attributes (~15 avg each, the midpoint of the 5-25 roll
// range) so every new character starts with the same overall total — only its distribution
// across attributes is random. Prevents anyone from lucking into a stronger (or weaker)
// character overall than anyone else. Deliberately kept low (squarely Untrained/Novice on
// the shared stat-band scale — a lucky roll tops out at Novice, never Apprentice or above) so
// a fresh character is never more than a novice at anything; real proficiency only comes from
// playing (`maybeImproveAttribute`) or a permanent item boost, not the initial roll.
const ATTRIBUTE_POINT_POOL = 135;

/** Growth ceiling for attributes, mirroring `MAX_SKILL` in `skills.ts` — attributes roll
 * 5-25 at creation but can climb all the way to this via `maybeImproveAttribute` or a
 * permanent item boost. */
export const MAX_ATTRIBUTE = 100;

function rollAttribute(): number {
  // 5-25 range, simplified stat roll: enough spread to matter, not enough to trivialize checks.
  return ATTRIBUTE_MIN + Math.floor(Math.random() * (ATTRIBUTE_MAX - ATTRIBUTE_MIN + 1));
}

/**
 * Learn-by-doing for attributes, mirroring `maybeImproveSkill` but dampened: attributes
 * represent more fundamental traits than a practiced technique, so they should climb toward
 * `MAX_ATTRIBUTE` far more slowly than a skill climbs toward `MAX_SKILL`.
 */
export function maybeImproveAttribute(attributes: Attributes, attribute: AttributeName, succeeded: boolean): boolean {
  const current = attributes[attribute];
  if (current >= MAX_ATTRIBUTE) return false;
  const base = Math.max(0.005, ((MAX_ATTRIBUTE - current) / MAX_ATTRIBUTE) * 0.1);
  const chance = succeeded ? base : base / 2;
  if (Math.random() < chance) {
    attributes[attribute] = current + 1;
    return true;
  }
  return false;
}

/** Rolls a full, balanced set of attributes: each starts at ATTRIBUTE_MIN, then points are
 * handed out one at a time to random attributes (skipping any already at ATTRIBUTE_MAX) until
 * the fixed pool is spent. Every new character ends up with the same total, just distributed
 * differently, so no one can start with an unfair overall advantage. */
function rollBalancedAttributes(): Attributes {
  const attributes = {} as Attributes;
  for (const name of ATTRIBUTE_NAMES) attributes[name] = ATTRIBUTE_MIN;

  const eligible = [...ATTRIBUTE_NAMES];
  let remaining = ATTRIBUTE_POINT_POOL - ATTRIBUTE_MIN * ATTRIBUTE_NAMES.length;
  while (remaining > 0 && eligible.length > 0) {
    const index = Math.floor(Math.random() * eligible.length);
    const name = eligible[index];
    attributes[name]++;
    remaining--;
    if (attributes[name] >= ATTRIBUTE_MAX) eligible.splice(index, 1);
  }

  return attributes;
}

function rollMaxHealth(constitution: number): number {
  return 40 + constitution;
}

/** Fills in any attribute/skill names missing from a (possibly partial) record — newly rolled
 * for attributes, zeroed for skills — so a sheet always has every current stat regardless of
 * when it was created. Existing values are left untouched. Needed because older saved
 * characters predate attributes/skills added after they were created; without this their
 * missing keys show up as `null` (attributes, via NaN arithmetic) or simply don't render
 * (skills, since the key is absent) on the client. */
export function fillMissingStats(
  attributes: Partial<Attributes>,
  skills: Partial<Skills>,
): { attributes: Attributes; skills: Skills } {
  const filledAttributes = { ...attributes } as Attributes;
  for (const name of ATTRIBUTE_NAMES) {
    if (filledAttributes[name] === undefined) filledAttributes[name] = rollAttribute();
  }

  const filledSkills = { ...skills } as Skills;
  for (const name of SKILL_NAMES) {
    if (filledSkills[name] === undefined) filledSkills[name] = 0;
  }

  return { attributes: filledAttributes, skills: filledSkills };
}

export function createCharacterSheet(username: string): CharacterSheet {
  const { attributes, skills } = fillMissingStats(rollBalancedAttributes(), {});
  const maxHealth = rollMaxHealth(attributes.constitution);

  return {
    username,
    attributes,
    skills,
    inventory: [],
    location: START_ROOM_ID,
    health: maxHealth,
    maxHealth,
    statusEffects: [],
    consumedPermanentBoosts: [],
    skillCooldowns: {},
  };
}
