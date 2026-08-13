import { afterEach, describe, expect, it, vi } from "vitest";
import { appraisePlayer } from "./appraisal";
import { createCharacterSheet } from "./character";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("appraisePlayer", () => {
  it("reports the target's true stat bands when the observer's intelligence is maxed out", () => {
    const observer = createCharacterSheet("alice");
    observer.attributes.intelligence = 100;
    const target = createCharacterSheet("bob");
    target.attributes.strength = 40; // Apprentice
    target.attributes.agility = 60; // Competent
    target.attributes.armour = 10; // Untrained
    target.attributes.constitution = 90; // Expert
    target.skills.attack = 75; // Journeyman

    // Even with maximal random noise, zero spread means fuzz() never applies it.
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    const result = appraisePlayer(observer, target);
    expect(result).toBe(
      "bob looks: strength Apprentice, agility Competent, armour Untrained, constitution Expert, attack Journeyman.",
    );
  });

  it("fuzzes the reading further from the truth as the observer's intelligence drops", () => {
    const observer = createCharacterSheet("alice");
    observer.attributes.intelligence = 0;
    const target = createCharacterSheet("bob");
    target.attributes.strength = 50;
    target.attributes.agility = 50;
    target.attributes.armour = 50;
    target.attributes.constitution = 50;
    target.skills.attack = 50;

    // Math.random() = 1 pushes fuzz() to its maximum positive offset every call.
    vi.spyOn(Math, "random").mockReturnValue(0.999999);

    const result = appraisePlayer(observer, target);
    // spread = round(30 * (1 - 0/100)) = 30, so every stat reads at 50 + 30 = 80 (Journeyman).
    expect(result).toBe(
      "bob looks: strength Journeyman, agility Journeyman, armour Journeyman, constitution Journeyman, attack Journeyman.",
    );
  });

  it("clamps a fuzzed reading to the 0-100 range", () => {
    const observer = createCharacterSheet("alice");
    observer.attributes.intelligence = 0;
    const target = createCharacterSheet("bob");
    target.attributes.strength = 5;
    target.attributes.agility = 5;
    target.attributes.armour = 5;
    target.attributes.constitution = 5;
    target.skills.attack = 5;

    // Math.random() = 0 pushes fuzz() to its maximum negative offset every call.
    vi.spyOn(Math, "random").mockReturnValue(0);

    const result = appraisePlayer(observer, target);
    // spread = 30, so every stat would read 5 - 30 = -25, clamped to 0 (Untrained).
    expect(result).toBe(
      "bob looks: strength Untrained, agility Untrained, armour Untrained, constitution Untrained, attack Untrained.",
    );
  });
});