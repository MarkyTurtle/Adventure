import { describe, expect, it } from "vitest";
import { CharacterSheet } from "@adventure/shared";
import { createCharacterSheet } from "../engine/character";
import { createAccount, getAccount, saveCharacter } from "./db";

describe("persistence round-trip", () => {
  it("stores and reloads health, maxHealth, and statusEffects on account creation", () => {
    const sheet = createCharacterSheet("hpplayer");
    createAccount("hpplayer", "hash", sheet);

    const reloaded = getAccount("hpplayer");
    expect(reloaded?.sheet.health).toBe(sheet.health);
    expect(reloaded?.sheet.maxHealth).toBe(sheet.maxHealth);
    expect(reloaded?.sheet.statusEffects).toEqual([]);
  });

  it("persists changes to health and statusEffects made after creation", () => {
    const sheet = createCharacterSheet("hpplayer2");
    createAccount("hpplayer2", "hash", sheet);

    sheet.health = 12;
    sheet.statusEffects = [{ id: "effect-1", attribute: "luck", amount: -2, expiresAt: Date.now() + 60_000, label: "curse" }];
    saveCharacter(sheet);

    const reloaded = getAccount("hpplayer2");
    expect(reloaded?.sheet.health).toBe(12);
    expect(reloaded?.sheet.statusEffects).toEqual(sheet.statusEffects);
  });

  it("backfills attribute/skill keys missing from a record saved before they existed", () => {
    // Simulates an account saved before armour/agility/etc. and healing/defense/etc. existed:
    // only the original four attributes and four skills are present in the stored JSON.
    const legacySheet = {
      ...createCharacterSheet("legacyplayer"),
      attributes: { strength: 7, perception: 4, luck: 6, wits: 5 },
      skills: { climbing: 3, spelunking: 0, searching: 0, magicWords: 0 },
    } as CharacterSheet;
    createAccount("legacyplayer", "hash", legacySheet);

    const reloaded = getAccount("legacyplayer");
    expect(reloaded?.sheet.attributes.strength).toBe(7); // preserved
    expect(reloaded?.sheet.attributes.armour).toBeGreaterThanOrEqual(3);
    expect(reloaded?.sheet.attributes.armour).toBeLessThanOrEqual(8);
    expect(reloaded?.sheet.skills.climbing).toBe(3); // preserved
    expect(reloaded?.sheet.skills.theft).toBe(0); // backfilled
  });
});
