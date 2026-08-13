import { describe, expect, it } from "vitest";
import { CharacterSheet } from "@adventure/shared";
import { createCharacterSheet } from "../engine/character";
import { WorldState } from "../engine/world";
import { createAccount, getAccount, loadWorldState, saveCharacter, saveWorldState } from "./db";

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
    expect(reloaded?.sheet.attributes.armour).toBeGreaterThanOrEqual(5);
    expect(reloaded?.sheet.attributes.armour).toBeLessThanOrEqual(25);
    expect(reloaded?.sheet.skills.climbing).toBe(3); // preserved
    expect(reloaded?.sheet.skills.theft).toBe(0); // backfilled
  });

  it("persists changes to consumedPermanentBoosts made after creation", () => {
    const sheet = createCharacterSheet("boostplayer");
    createAccount("boostplayer", "hash", sheet);

    sheet.consumedPermanentBoosts = ["strength_tonic"];
    saveCharacter(sheet);

    const reloaded = getAccount("boostplayer");
    expect(reloaded?.sheet.consumedPermanentBoosts).toEqual(["strength_tonic"]);
  });

  it("persists changes to skillCooldowns made after creation", () => {
    const sheet = createCharacterSheet("cooldownplayer");
    createAccount("cooldownplayer", "hash", sheet);

    sheet.skillCooldowns = { "move:dusty_hall:north": 12345 };
    saveCharacter(sheet);

    const reloaded = getAccount("cooldownplayer");
    expect(reloaded?.sheet.skillCooldowns).toEqual({ "move:dusty_hall:north": 12345 });
  });
});

describe("world state persistence", () => {
  it("returns undefined before anything has been saved", () => {
    expect(loadWorldState()).toBeUndefined();
  });

  it("round-trips unlocked exits, found hidden items, room stock, and respawn timers", () => {
    const state: WorldState = {
      unlockedExits: ["locked_door_area:east"],
      foundHiddenItems: ["brass_key"],
      itemsByRoom: { cabin: [{ itemId: "lantern", quantity: 2 }], clearing: [] },
      depletedAt: { "debris_room:rusty_knife": 12345 },
    };

    saveWorldState(state);

    expect(loadWorldState()).toEqual(state);
  });

  it("overwrites the previous save rather than accumulating rows", () => {
    saveWorldState({ unlockedExits: ["a:north"], foundHiddenItems: [], itemsByRoom: {}, depletedAt: {} });
    saveWorldState({ unlockedExits: ["b:south"], foundHiddenItems: [], itemsByRoom: {}, depletedAt: {} });

    expect(loadWorldState()?.unlockedExits).toEqual(["b:south"]);
  });
});
