import { describe, expect, it } from "vitest";
import { attributeBand } from "./game-types";

describe("attributeBand", () => {
  it.each([
    [0, "Novice"],
    [3, "Novice"],
    [4, "Apprentice"],
    [5, "Apprentice"],
    [6, "Competent"],
    [7, "Competent"],
    [8, "Journeyman"],
    [9, "Journeyman"],
    [10, "Expert"],
    [12, "Master"],
    [14, "Legend"],
    [100, "Legend"],
  ])("bands %i as %s", (value, expected) => {
    expect(attributeBand(value)).toBe(expected);
  });

  it("falls back to Novice below the lowest threshold", () => {
    expect(attributeBand(-5)).toBe("Novice");
  });
});
