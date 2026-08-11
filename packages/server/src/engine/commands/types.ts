import { OutputChannel } from "../channel";
import { World } from "../world";

export interface CommandContext {
  world: World;
  username: string;
  args: string;
  channel: OutputChannel;
}

export type CommandHandler = (ctx: CommandContext) => void;
