import { afterEach, describe, expect, it, vi } from "vitest";
import {
  IMPROVEMENT_COOLDOWN_MS,
  maybeImproveSkill,
  onImprovementCooldown,
  skillCheck,
  startImprovementCooldown,
} from "./skills";
import { SKILL_NAMES, Skills } from "@adventure/shared";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("skillCheck", () => {
  it("succeeds when the roll lands on or under the threshold", () => {
    // roll = 1 + floor(random * 100); random just under 0.5 -> roll 50
    vi.spyOn(Math, "random").mockReturnValue(0.49);
    expect(skillCheck(50, 0)).toBe(true); // threshold = 50 + 0/2 = 50
  });

  it("fails when the roll lands above the threshold", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // roll 51
    expect(skillCheck(50, 0)).toBe(false); // threshold = 50 + 0/2 = 50
  });

  it("clamps the threshold to a minimum of 5", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.04); // roll 5
    expect(skillCheck(0, 0)).toBe(true);
    vi.spyOn(Math, "random").mockReturnValue(0.05); // roll 6
    expect(skillCheck(0, 0)).toBe(false);
  });

  it("clamps the threshold to a maximum of 95", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.94); // roll 95
    expect(skillCheck(100, 100)).toBe(true); // threshold = min(95, 100 + 50) = 95
    vi.spyOn(Math, "random").mockReturnValue(0.95); // roll 96
    expect(skillCheck(100, 100)).toBe(false);
  });
});

describe("maybeImproveSkill", () => {
  function makeSkills(value: number): Skills {
    const skills = {} as Skills;
    for (const name of SKILL_NAMES) skills[name] = 0;
    skills.climbing = value;
    return skills;
  }

  it("bumps the skill by one when the random roll beats the improvement chance", () => {
    const skills = makeSkills(10);
    vi.spyOn(Math, "random").mockReturnValue(0);
    const improved = maybeImproveSkill(skills, "climbing", true);
    expect(improved).toBe(true);
    expect(skills.climbing).toBe(11);
  });

  it("does not improve when the random roll misses the chance", () => {
    const skills = makeSkills(10);
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    const improved = maybeImproveSkill(skills, "climbing", true);
    expect(improved).toBe(false);
    expect(skills.climbing).toBe(10);
  });

  it("gives failed attempts half the improvement chance of successful ones", () => {
    // At skill 50, base chance is 0.5 -> succeeded chance 0.5, failed chance 0.25.
    // A roll of 0.3 clears the succeeded threshold but not the failed one.
    const skills = makeSkills(50);
    vi.spyOn(Math, "random").mockReturnValue(0.3);
    expect(maybeImproveSkill(skills, "climbing", false)).toBe(false);
    expect(maybeImproveSkill({ ...skills }, "climbing", true)).toBe(true);
  });

  it("never improves past the max of 100", () => {
    const skills = makeSkills(100);
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(maybeImproveSkill(skills, "climbing", true)).toBe(false);
    expect(skills.climbing).toBe(100);
  });
});

describe("onImprovementCooldown / startImprovementCooldown", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports no cooldown for a context that has never improved", () => {
    expect(onImprovementCooldown({}, "move:dusty_hall:north")).toBe(false);
  });

  it("reports on cooldown immediately after starting one", () => {
    const cooldowns: Record<string, number> = {};
    startImprovementCooldown(cooldowns, "move:dusty_hall:north");
    expect(onImprovementCooldown(cooldowns, "move:dusty_hall:north")).toBe(true);
  });

  it("does not affect other contexts", () => {
    const cooldowns: Record<string, number> = {};
    startImprovementCooldown(cooldowns, "move:dusty_hall:north");
    expect(onImprovementCooldown(cooldowns, "move:cliff_ledge:up")).toBe(false);
  });

  it("expires after IMPROVEMENT_COOLDOWN_MS", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const cooldowns: Record<string, number> = {};
    startImprovementCooldown(cooldowns, "move:dusty_hall:north");

    vi.setSystemTime(IMPROVEMENT_COOLDOWN_MS - 1);
    expect(onImprovementCooldown(cooldowns, "move:dusty_hall:north")).toBe(true);

    vi.setSystemTime(IMPROVEMENT_COOLDOWN_MS + 1);
    expect(onImprovementCooldown(cooldowns, "move:dusty_hall:north")).toBe(false);
  });
});
