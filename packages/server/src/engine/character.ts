import { ATTRIBUTE_NAMES, Attributes, CharacterSheet, SKILL_NAMES, Skills } from "@adventure/shared";
import { START_ROOM_ID } from "./rooms";

function rollAttribute(): number {
  // 3-8 range, simplified stat roll: enough spread to matter, not enough to trivialize checks.
  return 3 + Math.floor(Math.random() * 6);
}

export function createCharacterSheet(username: string): CharacterSheet {
  const attributes = {} as Attributes;
  for (const name of ATTRIBUTE_NAMES) attributes[name] = rollAttribute();

  const skills = {} as Skills;
  for (const name of SKILL_NAMES) skills[name] = 0;

  return {
    username,
    attributes,
    skills,
    inventory: [],
    location: START_ROOM_ID,
  };
}
