export interface ParsedCommand {
  verb: string;
  args: string;
}

export function parseCommand(raw: string): ParsedCommand | null {
  const trimmed = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!trimmed) return null;
  const spaceIndex = trimmed.indexOf(" ");
  if (spaceIndex === -1) return { verb: trimmed, args: "" };
  return { verb: trimmed.slice(0, spaceIndex), args: trimmed.slice(spaceIndex + 1) };
}
