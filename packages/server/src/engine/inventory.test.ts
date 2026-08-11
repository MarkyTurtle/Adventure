import { describe, expect, it } from "vitest";
import { ItemStack } from "@adventure/shared";
import { addStack, hasItem, removeStack, stackQuantity } from "./inventory";

describe("addStack", () => {
  it("appends a new entry when the item isn't already present", () => {
    const stacks: ItemStack[] = [];
    addStack(stacks, "arrow", 3);
    expect(stacks).toEqual([{ itemId: "arrow", quantity: 3 }]);
  });

  it("merges into an existing entry", () => {
    const stacks: ItemStack[] = [{ itemId: "arrow", quantity: 3 }];
    addStack(stacks, "arrow", 2);
    expect(stacks).toEqual([{ itemId: "arrow", quantity: 5 }]);
  });
});

describe("removeStack", () => {
  it("removes up to the requested quantity and returns the amount removed", () => {
    const stacks: ItemStack[] = [{ itemId: "arrow", quantity: 5 }];
    expect(removeStack(stacks, "arrow", 2)).toBe(2);
    expect(stacks).toEqual([{ itemId: "arrow", quantity: 3 }]);
  });

  it("caps removal at what's available and deletes the entry when it hits zero", () => {
    const stacks: ItemStack[] = [{ itemId: "arrow", quantity: 2 }];
    expect(removeStack(stacks, "arrow", 5)).toBe(2);
    expect(stacks).toEqual([]);
  });

  it("returns 0 for an item that isn't present", () => {
    const stacks: ItemStack[] = [];
    expect(removeStack(stacks, "arrow", 1)).toBe(0);
  });
});

describe("stackQuantity / hasItem", () => {
  it("reports 0 / false for an absent item", () => {
    expect(stackQuantity([], "arrow")).toBe(0);
    expect(hasItem([], "arrow")).toBe(false);
  });

  it("reports the current quantity and satisfies hasItem at or under it", () => {
    const stacks: ItemStack[] = [{ itemId: "arrow", quantity: 4 }];
    expect(stackQuantity(stacks, "arrow")).toBe(4);
    expect(hasItem(stacks, "arrow", 4)).toBe(true);
    expect(hasItem(stacks, "arrow", 5)).toBe(false);
  });
});
