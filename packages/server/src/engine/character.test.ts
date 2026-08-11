import { afterEach, describe, expect, it, vi } from "vitest";
import { ATTRIBUTE_NAMES, SKILL_NAMES } from "@adventure/shared";
import { createCharacterSheet } from "./character";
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
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(createCharacterSheet("bob").attributes.strength).toBe(3);
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    expect(createCharacterSheet("bob").attributes.strength).toBe(8);
  });
});
