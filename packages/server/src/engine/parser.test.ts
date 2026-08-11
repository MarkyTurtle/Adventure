import { describe, expect, it } from "vitest";
import { parseCommand } from "./parser";

describe("parseCommand", () => {
  it("splits a verb and its arguments", () => {
    expect(parseCommand("take torch")).toEqual({ verb: "take", args: "torch" });
  });

  it("returns empty args for a bare verb", () => {
    expect(parseCommand("look")).toEqual({ verb: "look", args: "" });
  });

  it("lowercases and collapses whitespace", () => {
    expect(parseCommand("  TAKE   rusty   TORCH  ")).toEqual({ verb: "take", args: "rusty torch" });
  });

  it("keeps everything after the first space as args", () => {
    expect(parseCommand("say the magic word")).toEqual({ verb: "say", args: "the magic word" });
  });

  it("returns null for empty input", () => {
    expect(parseCommand("")).toBeNull();
    expect(parseCommand("   ")).toBeNull();
  });
});
