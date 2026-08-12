import { formatStackLabel } from "@adventure/shared";
import { CommandContext } from "./types";

export function handleInventory(ctx: CommandContext): void {
  const { world, username, channel } = ctx;
  const sheet = world.getSession(username).sheet;
  if (sheet.inventory.length === 0) {
    channel.output(username, "You aren't carrying anything.");
    return;
  }
  const labels = sheet.inventory.map(({ itemId, quantity }) => formatStackLabel(world.getItem(itemId), quantity));
  channel.output(username, `You are carrying: ${labels.join(", ")}.`);
}

export function handleSheet(ctx: CommandContext): void {
  ctx.channel.sendSheet(ctx.username);
}

export function handleWho(ctx: CommandContext): void {
  const { world, username, channel } = ctx;
  const names = Array.from(world.players.keys());
  channel.output(username, `Players online: ${names.join(", ")}.`);
}

const HELP_TEXT = [
  "Movement: north/n, south/s, east/e, west/w, up/u, down/d, in, out (or 'go <direction>')",
  "look - describe your surroundings again",
  "take <item> / drop <item> - or 'take 3 <item>' / 'take all <item>' for a specific amount",
  "inventory / i - list what you're carrying",
  "sheet / stats - show your attributes and skills",
  "search - look for anything hidden in the room",
  "search <player> - size up what someone's carrying, if you can do it without them noticing",
  "steal <item> from <player> / pickpocket - try to lift an item from someone without them noticing",
  "plant <item> on <player> / slip - covertly leave one of your items in someone's belongings, for better or worse",
  "attack <player> / hit / fight - take a swing at someone in the room",
  "heal [player] / cure - tend wounds; leave off the player to heal yourself",
  "say <message> - talk to others in the room (some words matter...)",
  "who - list connected players",
  "help - show this text",
].join("\n");

const ADMIN_HELP_TEXT = [
  "kick <username> - force-disconnect a stuck session",
  "promote <username> - grant another account admin rights",
  "reset <username> - wipe a player's attributes/skills/inventory and send them back to the start",
].join("\n");

export function handleHelp(ctx: CommandContext): void {
  const { world, username, channel } = ctx;
  const isAdmin = world.getSession(username).isAdmin;
  channel.output(username, isAdmin ? `${HELP_TEXT}\n${ADMIN_HELP_TEXT}` : HELP_TEXT);
}
