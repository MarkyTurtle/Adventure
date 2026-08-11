import { ItemStack } from "@adventure/shared";

export function stackQuantity(stacks: ItemStack[], itemId: string): number {
  return stacks.find((s) => s.itemId === itemId)?.quantity ?? 0;
}

export function hasItem(stacks: ItemStack[], itemId: string, quantity = 1): boolean {
  return stackQuantity(stacks, itemId) >= quantity;
}

export function addStack(stacks: ItemStack[], itemId: string, quantity: number): void {
  const existing = stacks.find((s) => s.itemId === itemId);
  if (existing) existing.quantity += quantity;
  else stacks.push({ itemId, quantity });
}

/** Removes up to `quantity` of itemId from stacks, returning the amount actually removed. */
export function removeStack(stacks: ItemStack[], itemId: string, quantity: number): number {
  const existing = stacks.find((s) => s.itemId === itemId);
  if (!existing) return 0;
  const removed = Math.min(existing.quantity, quantity);
  existing.quantity -= removed;
  if (existing.quantity <= 0) {
    const index = stacks.indexOf(existing);
    stacks.splice(index, 1);
  }
  return removed;
}
