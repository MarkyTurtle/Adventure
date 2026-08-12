import { ATTRIBUTE_NAMES, Attributes, CharacterSheet, SKILL_NAMES, Skills } from "@adventure/shared";
import { START_ROOM_ID } from "./rooms";

const ATTRIBUTE_MIN = 3;
const ATTRIBUTE_MAX = 8;
// Fixed budget spread across all attributes (~5.5 avg each, matching the old independent
// 3-8 roll's mean) so every new character starts with the same overall total — only its
// distribution across attributes is random. Prevents anyone from lucking into a
// stronger (or weaker) character overall than anyone else.
const ATTRIBUTE_POINT_POOL = 50;

function rollAttribute(): number {
  // 3-8 range, simplified stat roll: enough spread to matter, not enough to trivialize checks.
  return ATTRIBUTE_MIN + Math.floor(Math.random() * (ATTRIBUTE_MAX - ATTRIBUTE_MIN + 1));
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
  return 50 + constitution * 5;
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
  };
}
