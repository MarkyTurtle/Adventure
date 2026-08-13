import { afterEach, describe, expect, it, vi } from "vitest";
import { ATTRIBUTE_NAMES, Attributes, SKILL_NAMES } from "@adventure/shared";
import { createCharacterSheet, fillMissingStats, maybeImproveAttribute } from "./character";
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

  it("rolls every attribute in the 5-25 range and starts every skill at 0", () => {
    const sheet = createCharacterSheet("bob");
    for (const name of ATTRIBUTE_NAMES) {
      expect(sheet.attributes[name]).toBeGreaterThanOrEqual(5);
      expect(sheet.attributes[name]).toBeLessThanOrEqual(25);
    }
    for (const name of SKILL_NAMES) {
      expect(sheet.skills[name]).toBe(0);
    }
  });

  it("rolls the low and high ends of the attribute range", () => {
    // Every allocation pick lands on the first eligible attribute (index 0), so all 90
    // extra points pile onto the same attribute until it hits ATTRIBUTE_MAX, then spill
    // onto the next one in ATTRIBUTE_NAMES order.
    vi.spyOn(Math, "random").mockReturnValue(0);
    const sheet = createCharacterSheet("bob");
    expect(sheet.attributes[ATTRIBUTE_NAMES[0]]).toBe(25);
    expect(sheet.attributes[ATTRIBUTE_NAMES[1]]).toBe(25);
    expect(sheet.attributes[ATTRIBUTE_NAMES[2]]).toBe(25);
    expect(sheet.attributes[ATTRIBUTE_NAMES[3]]).toBe(25);
    expect(sheet.attributes[ATTRIBUTE_NAMES[4]]).toBe(15);
    expect(sheet.attributes[ATTRIBUTE_NAMES[5]]).toBe(5);
  });

  it("always allocates the same total number of attribute points, regardless of distribution", () => {
    for (let i = 0; i < 20; i++) {
      const { attributes } = createCharacterSheet("bob");
      const total = ATTRIBUTE_NAMES.reduce((sum, name) => sum + attributes[name], 0);
      expect(total).toBe(135);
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
    for (const name of ATTRIBUTE_NAMES.filter((n) => n !== "strength")) {
      expect(attributes[name]).toBeGreaterThanOrEqual(5);
      expect(attributes[name]).toBeLessThanOrEqual(25);
    }
  });

  it("backfills missing skills at 0", () => {
    const { skills } = fillMissingStats({}, { climbing: 10 });
    for (const name of SKILL_NAMES) {
      expect(skills[name]).toBe(name === "climbing" ? 10 : 0);
    }
  });
});

describe("maybeImproveAttribute", () => {
  function makeAttributes(value: number): Attributes {
    const attributes = {} as Attributes;
    for (const name of ATTRIBUTE_NAMES) attributes[name] = 0;
    attributes.strength = value;
    return attributes;
  }

  it("bumps the attribute by one when the random roll beats the improvement chance", () => {
    // At attribute 10, base chance is (100-10)/100*0.1 = 0.09.
    const attributes = makeAttributes(10);
    vi.spyOn(Math, "random").mockReturnValue(0);
    const improved = maybeImproveAttribute(attributes, "strength", true);
    expect(improved).toBe(true);
    expect(attributes.strength).toBe(11);
  });

  it("does not improve when the random roll misses the chance", () => {
    const attributes = makeAttributes(10);
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    const improved = maybeImproveAttribute(attributes, "strength", true);
    expect(improved).toBe(false);
    expect(attributes.strength).toBe(10);
  });

  it("gives failed attempts half the improvement chance of successful ones", () => {
    // At attribute 50, base chance is 0.05 -> succeeded chance 0.05, failed chance 0.025.
    // A roll of 0.03 clears the succeeded threshold but not the failed one.
    const attributes = makeAttributes(50);
    vi.spyOn(Math, "random").mockReturnValue(0.03);
    expect(maybeImproveAttribute(attributes, "strength", false)).toBe(false);
    expect(maybeImproveAttribute({ ...attributes }, "strength", true)).toBe(true);
  });

  it("never improves past the max of 100", () => {
    const attributes = makeAttributes(100);
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(maybeImproveAttribute(attributes, "strength", true)).toBe(false);
    expect(attributes.strength).toBe(100);
  });
});
