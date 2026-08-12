import { afterEach, describe, expect, it, vi } from "vitest";
import { ATTRIBUTE_NAMES, SKILL_NAMES } from "@adventure/shared";
import { createCharacterSheet, fillMissingStats } from "./character";
import { START_ROOM_ID } from "./rooms";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createCharacterSheet", () => {
  it("starts a fresh character in the starting room with an empty inventory", () => {
    const sheet = createCharacterSheet("bob");
    expect(sheet.username).toBe("bob");
    expect(sheet.location).toBe(START_ROOM_ID);
    expect(sheet.inventory).toEqual([]);
  });

  it("rolls every attribute in the 3-8 range and starts every skill at 0", () => {
    const sheet = createCharacterSheet("bob");
    for (const name of ATTRIBUTE_NAMES) {
      expect(sheet.attributes[name]).toBeGreaterThanOrEqual(3);
      expect(sheet.attributes[name]).toBeLessThanOrEqual(8);
    }
    for (const name of SKILL_NAMES) {
      expect(sheet.skills[name]).toBe(0);
    }
  });

  it("rolls the low and high ends of the attribute range", () => {
    // Every allocation pick lands on the first eligible attribute (index 0), so all 23
    // extra points pile onto the same attribute until it hits ATTRIBUTE_MAX, then spill
    // onto the next one in ATTRIBUTE_NAMES order.
    vi.spyOn(Math, "random").mockReturnValue(0);
    const sheet = createCharacterSheet("bob");
    expect(sheet.attributes[ATTRIBUTE_NAMES[0]]).toBe(8);
    expect(sheet.attributes[ATTRIBUTE_NAMES[1]]).toBe(8);
    expect(sheet.attributes[ATTRIBUTE_NAMES[2]]).toBe(8);
    expect(sheet.attributes[ATTRIBUTE_NAMES[3]]).toBe(8);
    expect(sheet.attributes[ATTRIBUTE_NAMES[4]]).toBe(6);
    expect(sheet.attributes[ATTRIBUTE_NAMES[5]]).toBe(3);
  });

  it("always allocates the same total number of attribute points, regardless of distribution", () => {
    for (let i = 0; i < 20; i++) {
      const { attributes } = createCharacterSheet("bob");
      const total = ATTRIBUTE_NAMES.reduce((sum, name) => sum + attributes[name], 0);
      expect(total).toBe(50);
    }
  });
});

describe("fillMissingStats", () => {
  it("leaves values that are already present untouched", () => {
    const { attributes, skills } = fillMissingStats({ strength: 7 }, { climbing: 42 });
    expect(attributes.strength).toBe(7);
    expect(skills.climbing).toBe(42);
  });

  it("backfills attributes missing from a partial (e.g. older-save) record within the roll range", () => {
    const { attributes } = fillMissingStats({ strength: 7 }, {});
    for (const name of ATTRIBUTE_NAMES) {
      expect(attributes[name]).toBeGreaterThanOrEqual(3);
      expect(attributes[name]).toBeLessThanOrEqual(8);
    }
  });

  it("backfills missing skills at 0", () => {
    const { skills } = fillMissingStats({}, { climbing: 10 });
    for (const name of SKILL_NAMES) {
      expect(skills[name]).toBe(name === "climbing" ? 10 : 0);
    }
  });
});
