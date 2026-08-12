import { AttributeName, SkillName } from "@adventure/shared";

/** Attribute+skill check gating a specific movement exit. Keyed by `${roomId}:${direction}`. */
export interface ExitGate {
  attribute: AttributeName;
  skill: SkillName;
  successText: string;
  failText: string;
}

export const EXIT_GATES: Record<string, ExitGate> = {
  "winding_passage:down": {
    attribute: "wits",
    skill: "spelunking",
    successText: "You wriggle through the tight crack and pop out the other side, dusty but through.",
    failText: "You wedge yourself halfway into the crack and have to squirm back out. Maybe with more practice.",
  },
  "stream_bank:west": {
    attribute: "wits",
    skill: "spelunking",
    successText: "You pick your way across the ford without losing your footing.",
    failText: "The current knocks your legs out from under you and you scramble back to the bank, soaked.",
  },
  "dusty_hall:north": {
    attribute: "strength",
    skill: "climbing",
    successText: "You find good holds and haul yourself up onto the ledge above.",
    failText: "Your foot slips and you drop back down, scraped but unhurt.",
  },
  "cliff_ledge:up": {
    attribute: "strength",
    skill: "climbing",
    successText: "You work your way up the handholds and pull yourself onto the gallery.",
    failText: "You can't find purchase on the last stretch and climb back down to the ledge.",
  },
};

/** A locked exit requiring a specific item to be in the mover's inventory. Once unlocked by
 * anyone, it stays unlocked for the whole world. */
export interface LockedExit {
  requiredItemId: string;
  lockedText: string;
  unlockedText: string;
  /** Appended to the room description while this exit is still locked. */
  lockedRoomNote: string;
  /** Appended to the room description once this exit has been unlocked. */
  openRoomNote: string;
}

export const LOCKED_EXITS: Record<string, LockedExit> = {
  "locked_door_area:east": {
    requiredItemId: "brass_key",
    lockedText: "The iron-bound door is locked fast. You'll need something to open it.",
    unlockedText: "The brass key turns with a heavy clunk and the door swings open.",
    lockedRoomNote: "It's locked.",
    openRoomNote: "It stands unlocked.",
  },
};

/** A hidden item that only appears in a room after a successful `search`. Once found by anyone,
 * it's found for everyone (it behaves as a normal room item from then on). */
export interface SearchableRoom {
  itemId: string;
  attribute: AttributeName;
  skill: SkillName;
  successText: string;
  failText: string;
}

export const SEARCHABLE_ROOMS: Record<string, SearchableRoom> = {
  bone_room: {
    itemId: "brass_key",
    attribute: "perception",
    skill: "searching",
    successText: "Half-buried under a pile of bones, you spot a brass key.",
    failText: "You turn over the bones but don't find anything of note.",
  },
};

/** A spoken word with an effect in a specific room. Keyed by roomId, since the same word can do
 * different things (or nothing) in different places. */
export interface MagicWordEffect {
  word: string;
  destinationRoomId: string;
  requiresCheck?: { attribute: AttributeName; skill: SkillName };
  successText: string;
  failText?: string;
}

export const MAGIC_WORD_EFFECTS: Record<string, MagicWordEffect> = {
  echoing_chamber: {
    word: "echo",
    destinationRoomId: "secret_vault",
    requiresCheck: { attribute: "wits", skill: "magicWords" },
    successText: "You call out and, impossibly, the echo answers first. The chamber wall isn't a wall at all.",
    failText: "Your voice comes back to you, badly mangled. Nothing else happens.",
  },
  secret_vault: {
    word: "echo",
    destinationRoomId: "echoing_chamber",
    successText: "You call out and the hum in the walls carries you back the way you came.",
  },
};
