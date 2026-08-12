import { parseCommand } from "../parser";
import { OutputChannel } from "../channel";
import { World } from "../world";
import { handleKick, handlePromote, handleReset } from "./admin";
import { handleAttack, handleHeal } from "./combat";
import { handleDrop, handleTake } from "./item-actions";
import { handleLook } from "./look";
import { handleHelp, handleInventory, handleSheet, handleWho } from "./meta";
import { handleMove, resolveDirection } from "./movement";
import { handleSearch } from "./search";
import { handleSay } from "./say";
import { handlePlant, handleSteal } from "./theft";
import { CommandContext } from "./types";

const VERB_HANDLERS: Record<string, (ctx: CommandContext) => void> = {
  look: handleLook,
  l: handleLook,
  take: handleTake,
  get: handleTake,
  drop: handleDrop,
  inventory: handleInventory,
  i: handleInventory,
  inv: handleInventory,
  sheet: handleSheet,
  stats: handleSheet,
  search: handleSearch,
  steal: handleSteal,
  pickpocket: handleSteal,
  plant: handlePlant,
  slip: handlePlant,
  attack: handleAttack,
  hit: handleAttack,
  fight: handleAttack,
  heal: handleHeal,
  cure: handleHeal,
  say: handleSay,
  who: handleWho,
  help: handleHelp,
  "?": handleHelp,
  kick: handleKick,
  promote: handlePromote,
  reset: handleReset,
};

export function dispatchCommand(raw: string, world: World, username: string, channel: OutputChannel): void {
  const parsed = parseCommand(raw);
  if (!parsed) {
    channel.output(username, `I don't understand that. Type "help" for a list of commands.`);
    return;
  }

  const { verb, args } = parsed;
  const ctx: CommandContext = { world, username, args, channel };

  const direction = resolveDirection(verb === "go" || verb === "walk" || verb === "move" ? args : verb);
  if (direction) {
    handleMove(ctx, direction);
    return;
  }

  const handler = VERB_HANDLERS[verb];
  if (!handler) {
    channel.output(username, `I don't understand "${verb}". Type "help" for a list of commands.`);
    return;
  }
  handler(ctx);
}
