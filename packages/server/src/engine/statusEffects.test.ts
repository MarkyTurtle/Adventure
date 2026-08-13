import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterSheet, ItemDefinition } from "@adventure/shared";
import { createCharacterSheet, MAX_ATTRIBUTE } from "./character";
import {
  applyPermanentBoost,
  applyPickupEffect,
  applyStatusEffect,
  effectiveAttribute,
  effectiveAttributes,
  pruneExpiredEffects,
} from "./statusEffects";

afterEach(() => {
  vi.useRealTimers();
});

function sheet(): CharacterSheet {
  return createCharacterSheet("alice");
}

describe("pruneExpiredEffects", () => {
  it("drops effects whose expiry has passed and keeps active ones", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const s = sheet();
    applyStatusEffect(s, "luck", -2, 1000, "curse");
    applyStatusEffect(s, "strength", 1, 5000, "boon");

    vi.setSystemTime(1001);
    pruneExpiredEffects(s);

    expect(s.statusEffects).toHaveLength(1);
    expect(s.statusEffects[0].label).toBe("boon");
  });
});

describe("effectiveAttribute", () => {
  it("sums all active modifiers for the given attribute", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const s = sheet();
    s.attributes.luck = 5;
    applyStatusEffect(s, "luck", -2, 10_000, "curse");
    applyStatusEffect(s, "luck", 1, 10_000, "boon");

    expect(effectiveAttribute(s, "luck")).toBe(4);
  });

  it("clamps to a minimum of 1 even under a heavy curse", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const s = sheet();
    s.attributes.luck = 3;
    applyStatusEffect(s, "luck", -50, 10_000, "heavy curse");

    expect(effectiveAttribute(s, "luck")).toBe(1);
  });

  it("ignores expired effects", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const s = sheet();
    s.attributes.luck = 5;
    applyStatusEffect(s, "luck", -2, 1000, "curse");

    vi.setSystemTime(2000);
    expect(effectiveAttribute(s, "luck")).toBe(5);
  });

  it("leaves unaffected attributes untouched via effectiveAttributes", () => {
    const s = sheet();
    s.attributes.strength = 6;
    const result = effectiveAttributes(s);
    expect(result.strength).toBe(6);
  });
});

describe("applyPickupEffect", () => {
  const cursedItem: ItemDefinition = {
    id: "cursed_ring",
    name: "cursed ring",
    description: "test",
    portable: true,
    onPickupEffect: { attribute: "luck", amount: -3, durationMs: 60_000 },
  };
  const plainItem: ItemDefinition = {
    id: "rock",
    name: "rock",
    description: "test",
    portable: true,
  };

  it("returns undefined and applies nothing for an item with no effect", () => {
    const s = sheet();
    expect(applyPickupEffect(s, plainItem)).toBeUndefined();
    expect(s.statusEffects).toEqual([]);
  });

  it("applies the effect and names the item when revealing the source", () => {
    const s = sheet();
    const message = applyPickupEffect(s, cursedItem, true);
    expect(s.statusEffects).toHaveLength(1);
    expect(s.statusEffects[0]).toMatchObject({ attribute: "luck", amount: -3 });
    expect(message).toContain("cursed ring");
  });

  it("applies the effect without naming the item when the source is hidden", () => {
    const s = sheet();
    const message = applyPickupEffect(s, cursedItem, false);
    expect(s.statusEffects).toHaveLength(1);
    expect(message).not.toContain("cursed ring");
  });
});

describe("applyPermanentBoost", () => {
  const boostItem: ItemDefinition = {
    id: "tonic",
    name: "tonic",
    description: "test",
    portable: true,
    onPickupPermanentBoost: { attribute: "strength", amount: 15 },
  };
  const plainItem: ItemDefinition = {
    id: "rock",
    name: "rock",
    description: "test",
    portable: true,
  };

  it("returns undefined and applies nothing for an item with no permanent boost", () => {
    const s = sheet();
    const before = s.attributes.strength;
    expect(applyPermanentBoost(s, plainItem)).toBeUndefined();
    expect(s.attributes.strength).toBe(before);
    expect(s.consumedPermanentBoosts).toEqual([]);
  });

  it("permanently increases the base attribute and records the item as consumed", () => {
    const s = sheet();
    const before = s.attributes.strength;
    const message = applyPermanentBoost(s, boostItem);
    expect(s.attributes.strength).toBe(before + 15);
    expect(s.consumedPermanentBoosts).toEqual(["tonic"]);
    expect(message).toContain("permanently");
  });

  it("does not re-apply the boost on a repeat pickup of the same item", () => {
    const s = sheet();
    applyPermanentBoost(s, boostItem);
    const afterFirst = s.attributes.strength;

    const message = applyPermanentBoost(s, boostItem);
    expect(message).toBeUndefined();
    expect(s.attributes.strength).toBe(afterFirst);
    expect(s.consumedPermanentBoosts).toEqual(["tonic"]);
  });

  it("clamps the boosted attribute to MAX_ATTRIBUTE", () => {
    const s = sheet();
    s.attributes.strength = MAX_ATTRIBUTE - 5;
    applyPermanentBoost(s, boostItem);
    expect(s.attributes.strength).toBe(MAX_ATTRIBUTE);
  });
});
