import { formatStackLabel, ItemDefinition } from "@adventure/shared";
import { addStack, removeStack, stackQuantity } from "../inventory";
import { applyPermanentBoost, applyPickupEffect } from "../statusEffects";
import { CommandContext } from "./types";

interface ParsedQuantity {
  /** Requested amount, or "all" to mean "as much as is available". */
  quantity: number | "all";
  name: string;
}

/** "the brass lantern" for a single item, "3x rusty knife" / "12 oz of gold dust" otherwise. */
function describeStack(item: ItemDefinition, quantity: number): string {
  const label = formatStackLabel(item, quantity);
  return quantity === 1 && item.unit !== "weight" ? `the ${label}` : label;
}

function parseQuantity(args: string): ParsedQuantity | null {
  const match = args.match(/^(\d+|all)\s+(.+)$/);
  if (!match) return { quantity: 1, name: args };
  if (match[1] === "all") return { quantity: "all", name: match[2] };
  const quantity = parseInt(match[1], 10);
  if (quantity <= 0) return null;
  return { quantity, name: match[2] };
}

export function handleTake(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  if (!args) {
    channel.output(username, "Take what?");
    return;
  }
  const parsed = parseQuantity(args);
  if (!parsed) {
    channel.output(username, "Take how many?");
    return;
  }

  const session = world.getSession(username);
  const roomId = session.sheet.location;

  if (world.getRoom(roomId).dark && !world.hasLight(username)) {
    channel.output(username, "It's too dark to find anything in here.");
    return;
  }

  const itemId = world.findItemIdByName(parsed.name);
  const available = itemId ? stackQuantity(world.itemsInRoom(roomId), itemId) : 0;
  if (!itemId || available === 0) {
    channel.output(username, `You don't see a ${parsed.name} here.`);
    return;
  }

  const item = world.getItem(itemId);
  if (!item.portable) {
    channel.output(username, `You can't take the ${item.name}.`);
    return;
  }

  const requested = parsed.quantity === "all" ? available : Math.min(parsed.quantity, available);
  world.removeItemFromRoom(roomId, itemId, requested);
  addStack(session.sheet.inventory, itemId, requested);
  const effectMessage = applyPickupEffect(session.sheet, item);
  const boostMessage = applyPermanentBoost(session.sheet, item);

  channel.output(username, `You take ${describeStack(item, requested)}.`);
  if (effectMessage) channel.output(username, effectMessage);
  if (boostMessage) channel.output(username, boostMessage);
  channel.broadcast(roomId, `${username} picks up ${describeStack(item, requested)}.`, username);
  channel.sendState(username);
  channel.sendSheet(username);
}

export function handleDrop(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  if (!args) {
    channel.output(username, "Drop what?");
    return;
  }
  const parsed = parseQuantity(args);
  if (!parsed) {
    channel.output(username, "Drop how many?");
    return;
  }

  const session = world.getSession(username);
  const roomId = session.sheet.location;

  const itemId = world.findItemIdByName(parsed.name);
  const carried = itemId ? stackQuantity(session.sheet.inventory, itemId) : 0;
  if (!itemId || carried === 0) {
    channel.output(username, `You aren't carrying a ${parsed.name}.`);
    return;
  }

  const item = world.getItem(itemId);
  const requested = parsed.quantity === "all" ? carried : Math.min(parsed.quantity, carried);
  removeStack(session.sheet.inventory, itemId, requested);
  world.addItemToRoom(roomId, itemId, requested);

  channel.output(username, `You drop ${describeStack(item, requested)}.`);
  channel.broadcast(roomId, `${username} drops ${describeStack(item, requested)}.`, username);
  channel.sendState(username);
  channel.sendSheet(username);
}
