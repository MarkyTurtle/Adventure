import { attributeBand, CharacterSheet, skillBand } from "@adventure/shared";
import { effectiveAttribute } from "./statusEffects";

/** Maximum a fuzzed reading can drift from the target's true value, at zero observer
 * intelligence. Scales linearly down to 0 drift at max (100) intelligence, so a sharp observer
 * reads a roommate's true stat band while a dull one gets a noisy guess. */
const MAX_FUZZ = 30;

function fuzz(trueValue: number, spread: number): number {
  if (spread <= 0) return trueValue;
  const noise = Math.floor(Math.random() * (spread * 2 + 1)) - spread;
  return Math.min(100, Math.max(0, trueValue + noise));
}

/** `attributeBand`/`skillBand` both draw from this same ordered label set (see
 * `STAT_BAND_THRESHOLDS` in shared/game-types.ts) — used here purely to turn a band label back
 * into an index for phrase selection, without duplicating the underlying numeric thresholds. */
const BAND_ORDER = ["Untrained", "Novice", "Apprentice", "Competent", "Journeyman", "Expert", "Master"];

function bandIndex(band: string): number {
  return BAND_ORDER.indexOf(band);
}

/** Descriptive phrases, one per band in `BAND_ORDER`, from weakest to strongest impression. */
const STRENGTH_PHRASES = [
  "frail",
  "not especially strong",
  "reasonably strong",
  "strong",
  "powerfully built",
  "immensely strong",
  "unnaturally strong",
];

const AGILITY_PHRASES = [
  "clumsy on their feet",
  "a little slow",
  "reasonably nimble",
  "quick on their feet",
  "graceful and fast",
  "startlingly quick",
  "impossibly fast",
];

const ARMOUR_PHRASES = [
  "unprotected",
  "lightly protected",
  "adequately armoured",
  "well armoured",
  "heavily armoured",
  "formidably armoured",
  "armoured like a walking fortress",
];

const CONSTITUTION_PHRASES = [
  "undernourished, or perhaps ill",
  "a little worn down",
  "in reasonable health",
  "hale and hearty",
  "remarkably robust",
  "practically tireless",
  "unnervingly vital",
];

const ATTACK_SENTENCES = [
  "You doubt they could hold their own in a fight.",
  "They don't look like much of a fighter.",
  "They might manage in a scrap if they had to.",
  "You think they could take care of themselves in a fight.",
  "They look like they'd win most fights.",
  "They look genuinely dangerous in a fight.",
  "You wouldn't want to fight them.",
];

/** Bands of Competent or above read as a broadly positive impression; below that, negative.
 * Used only to pick "and" vs. "but" between the build clause and the health clause. */
function isPositive(index: number): boolean {
  return index >= 3;
}

/**
 * A short, passive physical read on another player standing in the same room, written as a
 * natural sentence rather than a stat sheet — how strong/agile/armoured/healthy they look, and
 * whether they seem dangerous in a fight. Built from proficiency bands (never exact numbers, see
 * `attributeBand`/`skillBand`), not raw attributes. How close those bands are to the truth
 * depends on the observer's intelligence — sharp observers read people accurately, dull ones get
 * a noisy guess.
 *
 * Deliberately has no learn-by-doing hook: this fires for every player present on every
 * look/room-entry, with no risk or cost, so hooking XP to it would trivially bypass the
 * anti-farming cooldowns (see `skills.ts`) used at every other check call site.
 */
export function appraisePlayer(observer: CharacterSheet, target: CharacterSheet): string {
  const intelligence = effectiveAttribute(observer, "intelligence");
  const spread = Math.round(MAX_FUZZ * (1 - intelligence / 100));

  const strengthIdx = bandIndex(attributeBand(fuzz(effectiveAttribute(target, "strength"), spread)));
  const agilityIdx = bandIndex(attributeBand(fuzz(effectiveAttribute(target, "agility"), spread)));
  const armourIdx = bandIndex(attributeBand(fuzz(effectiveAttribute(target, "armour"), spread)));
  const constitutionIdx = bandIndex(attributeBand(fuzz(effectiveAttribute(target, "constitution"), spread)));
  const attackIdx = bandIndex(skillBand(fuzz(target.skills.attack, spread)));

  const buildPositive = isPositive(Math.round((strengthIdx + agilityIdx + armourIdx) / 3));
  const connector = buildPositive === isPositive(constitutionIdx) ? "and" : "but";

  return (
    `${target.username} looks like they could be ${STRENGTH_PHRASES[strengthIdx]}, ` +
    `${AGILITY_PHRASES[agilityIdx]}, and ${ARMOUR_PHRASES[armourIdx]}, ${connector} seem ` +
    `${CONSTITUTION_PHRASES[constitutionIdx]}. ${ATTACK_SENTENCES[attackIdx]}`
  );
}