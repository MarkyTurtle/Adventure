import { ATTRIBUTE_NAMES, AttributeName, Attributes, CharacterSheet, ItemDefinition, StatusEffect } from "@adventure/shared";

let effectSeq = 0;

/** Drops any status effects whose duration has elapsed. Called lazily wherever effects are read
 * or applied, rather than on a timer — mirrors the respawn-stock pattern in World. */
export function pruneExpiredEffects(sheet: CharacterSheet): void {
  const now = Date.now();
  sheet.statusEffects = sheet.statusEffects.filter((effect) => effect.expiresAt > now);
}

/** Base attribute plus any active status-effect modifiers for that attribute, clamped to a
 * minimum of 1 so a heavy curse can hobble a stat but never make a check impossible. */
export function effectiveAttribute(sheet: CharacterSheet, attribute: AttributeName): number {
  pruneExpiredEffects(sheet);
  const modifier = sheet.statusEffects
    .filter((effect) => effect.attribute === attribute)
    .reduce((sum, effect) => sum + effect.amount, 0);
  return Math.max(1, sheet.attributes[attribute] + modifier);
}

export function effectiveAttributes(sheet: CharacterSheet): Attributes {
  const result = {} as Attributes;
  for (const attribute of ATTRIBUTE_NAMES) result[attribute] = effectiveAttribute(sheet, attribute);
  return result;
}

export function applyStatusEffect(
  sheet: CharacterSheet,
  attribute: AttributeName,
  amount: number,
  durationMs: number,
  label: string,
): StatusEffect {
  pruneExpiredEffects(sheet);
  const effect: StatusEffect = {
    id: `effect-${Date.now()}-${effectSeq++}`,
    attribute,
    amount,
    expiresAt: Date.now() + durationMs,
    label,
  };
  sheet.statusEffects.push(effect);
  return effect;
}

/** Triggers an item's `onPickupEffect` (if it has one) on whoever's inventory it just entered.
 * `revealSource` controls whether the message names the item — pass false for a covertly
 * planted item, so the recipient feels the effect without learning what caused it. */
export function applyPickupEffect(sheet: CharacterSheet, item: ItemDefinition, revealSource = true): string | undefined {
  const effect = item.onPickupEffect;
  if (!effect) return undefined;
  applyStatusEffect(sheet, effect.attribute, effect.amount, effect.durationMs, effect.label ?? item.name);

  const boon = effect.amount >= 0;
  if (revealSource) {
    return boon
      ? `As you take the ${item.name}, a surge of vitality runs through you — your ${effect.attribute} feels stronger for a while.`
      : `As you take the ${item.name}, a cold shiver runs through you — your ${effect.attribute} feels weaker for a while.`;
  }
  return boon
    ? `You suddenly feel a surge of vitality — your ${effect.attribute} feels stronger for a while.`
    : `You suddenly feel a wave of weakness — your ${effect.attribute} feels weaker for a while.`;
}
