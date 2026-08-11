import { getAccount, setAdminFlag } from "../../persistence/db";
import { CommandContext } from "./types";

function requireAdmin(ctx: CommandContext): boolean {
  const { world, username, channel } = ctx;
  if (!world.getSession(username).isAdmin) {
    channel.output(username, "You don't have permission to do that.");
    return false;
  }
  return true;
}

/** Clears a stuck "already connected elsewhere" session, e.g. after an unclean disconnect. */
export function handleKick(ctx: CommandContext): void {
  if (!requireAdmin(ctx)) return;
  const { username, args, channel } = ctx;

  const target = args.trim();
  if (!target) {
    channel.output(username, "Kick who? Usage: kick <username>");
    return;
  }
  if (target === username) {
    channel.output(username, "You can't kick yourself. Just disconnect normally.");
    return;
  }
  if (getAccount(target)?.isAdmin) {
    channel.output(username, "Admins can't be kicked.");
    return;
  }

  const wasConnected = channel.disconnectUser(target);
  channel.output(
    username,
    wasConnected ? `Disconnected ${target}. They can log back in now.` : `${target} isn't connected.`,
  );
}

export function handlePromote(ctx: CommandContext): void {
  if (!requireAdmin(ctx)) return;
  const { username, args, channel } = ctx;

  const target = args.trim();
  if (!target) {
    channel.output(username, "Promote who? Usage: promote <username>");
    return;
  }
  if (!getAccount(target)) {
    channel.output(username, `No account named "${target}".`);
    return;
  }

  setAdminFlag(target, true);
  channel.output(username, `${target} is now an admin (takes effect next login).`);
}
