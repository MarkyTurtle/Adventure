import { describe, expect, it } from "vitest";
import { attributeBand, skillBand } from "./game-types";

describe("attributeBand", () => {
  it.each([
    [0, "Untrained"],
    [14, "Untrained"],
    [15, "Novice"],
    [29, "Novice"],
    [30, "Apprentice"],
    [49, "Apprentice"],
    [50, "Competent"],
    [69, "Competent"],
    [70, "Journeyman"],
    [84, "Journeyman"],
    [85, "Expert"],
    [94, "Expert"],
    [95, "Master"],
    [100, "Master"],
  ])("bands %i as %s", (value, expected) => {
    expect(attributeBand(value)).toBe(expected);
  });

  it("falls back to Untrained below the lowest threshold", () => {
    expect(attributeBand(-5)).toBe("Untrained");
  });
});

describe("skillBand", () => {
  it.each([
    [0, "Untrained"],
    [14, "Untrained"],
    [15, "Novice"],
    [29, "Novice"],
    [30, "Apprentice"],
    [49, "Apprentice"],
    [50, "Competent"],
    [69, "Competent"],
    [70, "Journeyman"],
    [84, "Journeyman"],
    [85, "Expert"],
    [94, "Expert"],
    [95, "Master"],
    [100, "Master"],
  ])("bands %i as %s", (value, expected) => {
    expect(skillBand(value)).toBe(expected);
  });

  it("falls back to Untrained below the lowest threshold", () => {
    expect(skillBand(-5)).toBe("Untrained");
  });
});
