import { afterEach, describe, expect, it, vi } from "vitest";
import { appraisePlayer } from "./appraisal";
import { createCharacterSheet } from "./character";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("appraisePlayer", () => {
  it("names the target and reads out a natural sentence, not a stat sheet", () => {
    const observer = createCharacterSheet("alice");
    observer.attributes.intelligence = 100;
    const target = createCharacterSheet("bob");

    vi.spyOn(Math, "random").mockReturnValue(0.999);

    const result = appraisePlayer(observer, target);
    expect(result).toMatch(/^bob looks like they could be /);
    expect(result).not.toMatch(/\d/); // no raw numbers, only prose
  });

  it("reports the target's true stat bands, via their matching phrase, when observer intelligence is maxed out", () => {
    const observer = createCharacterSheet("alice");
    observer.attributes.intelligence = 100;
    const target = createCharacterSheet("bob");
    target.attributes.strength = 40; // Apprentice -> "reasonably strong"
    target.attributes.agility = 60; // Competent -> "quick on their feet"
    target.attributes.armour = 10; // Untrained -> "unprotected"
    target.attributes.constitution = 90; // Expert -> "practically tireless"
    target.skills.attack = 75; // Journeyman -> win-most-fights sentence

    // Even with maximal random noise, zero spread means fuzz() never applies it.
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    const result = appraisePlayer(observer, target);
    expect(result).toContain("reasonably strong");
    expect(result).toContain("quick on their feet");
    expect(result).toContain("unprotected");
    expect(result).toContain("practically tireless");
    expect(result).toContain("They look like they'd win most fights.");
  });

  it("uses \"but\" between build and health when their impressions conflict, \"and\" when they agree", () => {
    const observer = createCharacterSheet("alice");
    observer.attributes.intelligence = 100;

    const strongButFrail = createCharacterSheet("bob");
    strongButFrail.attributes.strength = 90; // Expert
    strongButFrail.attributes.agility = 90; // Expert
    strongButFrail.attributes.armour = 90; // Expert
    strongButFrail.attributes.constitution = 5; // Untrained

    vi.spyOn(Math, "random").mockReturnValue(0.5);
    expect(appraisePlayer(observer, strongButFrail)).toContain(", but seem undernourished, or perhaps ill.");

    const consistentlyWeak = createCharacterSheet("carol");
    consistentlyWeak.attributes.strength = 5;
    consistentlyWeak.attributes.agility = 5;
    consistentlyWeak.attributes.armour = 5;
    consistentlyWeak.attributes.constitution = 5;

    expect(appraisePlayer(observer, consistentlyWeak)).toContain(", and seem undernourished, or perhaps ill.");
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

    // spread = round(30 * (1 - 0/100)) = 30, so every stat reads at 50 + 30 = 80 (Journeyman).
    const result = appraisePlayer(observer, target);
    expect(result).toContain("powerfully built");
    expect(result).toContain("graceful and fast");
    expect(result).toContain("heavily armoured");
    expect(result).toContain("remarkably robust");
    expect(result).toContain("They look like they'd win most fights.");
  });

  it("clamps a fuzzed reading to the 0-100 range instead of picking an out-of-bounds phrase", () => {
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

    // spread = 30, so every stat would read 5 - 30 = -25, clamped to 0 (Untrained).
    const result = appraisePlayer(observer, target);
    expect(result).toContain("frail");
    expect(result).toContain("clumsy on their feet");
    expect(result).toContain("unprotected");
    expect(result).toContain("undernourished, or perhaps ill");
    expect(result).toContain("You doubt they could hold their own in a fight.");
  });
});