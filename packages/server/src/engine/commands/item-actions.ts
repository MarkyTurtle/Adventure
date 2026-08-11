import { CommandContext } from "./types";

export function handleTake(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  if (!args) {
    channel.output(username, "Take what?");
    return;
  }
  const session = world.getSession(username);
  const roomId = session.sheet.location;

  if (world.getRoom(roomId).dark && !world.hasLight(username)) {
    channel.output(username, "It's too dark to find anything in here.");
    return;
  }

  const itemId = world.findItemIdByName(args);
  if (!itemId || !world.itemsInRoom(roomId).includes(itemId)) {
    channel.output(username, `You don't see a ${args} here.`);
    return;
  }

  const item = world.getItem(itemId);
  if (!item.portable) {
    channel.output(username, `You can't take the ${item.name}.`);
    return;
  }

  world.removeItemFromRoom(roomId, itemId);
  session.sheet.inventory.push(itemId);
  channel.output(username, `You take the ${item.name}.`);
  channel.broadcast(roomId, `${username} picks up the ${item.name}.`, username);
  channel.sendState(username);
  channel.sendSheet(username);
}

export function handleDrop(ctx: CommandContext): void {
  const { world, username, args, channel } = ctx;
  if (!args) {
    channel.output(username, "Drop what?");
    return;
  }
  const session = world.getSession(username);
  const roomId = session.sheet.location;

  const itemId = world.findItemIdByName(args);
  if (!itemId || !session.sheet.inventory.includes(itemId)) {
    channel.output(username, `You aren't carrying a ${args}.`);
    return;
  }

  const item = world.getItem(itemId);
  session.sheet.inventory = session.sheet.inventory.filter((id) => id !== itemId);
  world.addItemToRoom(roomId, itemId);
  channel.output(username, `You drop the ${item.name}.`);
  channel.broadcast(roomId, `${username} drops the ${item.name}.`, username);
  channel.sendState(username);
  channel.sendSheet(username);
}
