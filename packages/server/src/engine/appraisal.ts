import { AttributeName, attributeBand, CharacterSheet, skillBand } from "@adventure/shared";
import { effectiveAttribute, effectiveAttributes } from "./statusEffects";

const APPRAISED_ATTRIBUTES: AttributeName[] = ["strength", "agility", "armour", "constitution"];

/** Maximum a fuzzed reading can drift from the target's true value, at zero observer
 * intelligence. Scales linearly down to 0 drift at max (100) intelligence, so a sharp observer
 * reads a roommate's true stat band while a dull one gets a noisy guess. */
const MAX_FUZZ = 30;

function fuzz(trueValue: number, spread: number): number {
  if (spread <= 0) return trueValue;
  const noise = Math.floor(Math.random() * (spread * 2 + 1)) - spread;
  return Math.min(100, Math.max(0, trueValue + noise));
}

/**
 * A short, passive physical read on another player standing in the same room: a proficiency band
 * (never an exact number, see `attributeBand`/`skillBand`) for strength/agility/armour/
 * constitution/attack, derived from the target's own stats. How close those bands are to the
 * truth depends on the observer's intelligence — sharp observers read people accurately, dull
 * ones get a noisy guess.
 *
 * Deliberately has no learn-by-doing hook: this fires for every player present on every
 * look/room-entry, with no risk or cost, so hooking XP to it would trivially bypass the
 * anti-farming cooldowns (see `skills.ts`) used at every other check call site.
 */
export function appraisePlayer(observer: CharacterSheet, target: CharacterSheet): string {
  const intelligence = effectiveAttribute(observer, "intelligence");
  const spread = Math.round(MAX_FUZZ * (1 - intelligence / 100));
  const targetAttributes = effectiveAttributes(target);

  const parts = APPRAISED_ATTRIBUTES.map(
    (attribute) => `${attribute} ${attributeBand(fuzz(targetAttributes[attribute], spread))}`,
  );
  parts.push(`attack ${skillBand(fuzz(target.skills.attack, spread))}`);

  return `${target.username} looks: ${parts.join(", ")}.`;
}