export type AttributeName = "strength" | "perception" | "luck" | "wits";

export type SkillName = "climbing" | "spelunking" | "searching" | "magicWords";

export type Attributes = Record<AttributeName, number>;

export type Skills = Record<SkillName, number>;

export const ATTRIBUTE_NAMES: AttributeName[] = ["strength", "perception", "luck", "wits"];

export const SKILL_NAMES: SkillName[] = ["climbing", "spelunking", "searching", "magicWords"];

export type Direction = "north" | "south" | "east" | "west" | "up" | "down" | "in" | "out";

export const DIRECTIONS: Direction[] = ["north", "south", "east", "west", "up", "down", "in", "out"];

export const DIRECTION_ABBREVIATIONS: Record<string, Direction> = {
  n: "north",
  s: "south",
  e: "east",
  w: "west",
  u: "up",
  d: "down",
  in: "in",
  out: "out",
};

export interface ItemDefinition {
  id: string;
  name: string;
  description: string;
  portable: boolean;
  /** Optional short text appended to a room description when the item is present there. */
  roomNote?: string;
}

export interface RoomDefinition {
  id: string;
  name: string;
  description: string;
  exits: Partial<Record<Direction, string>>;
  dark?: boolean;
  /** Item ids initially placed in this room. */
  startingItems?: string[];
}

export interface ItemSummary {
  id: string;
  name: string;
}

export interface RoomView {
  id: string;
  name: string;
  description: string;
  exits: Direction[];
  dark: boolean;
}

export interface CharacterSheet {
  username: string;
  attributes: Attributes;
  skills: Skills;
  inventory: string[];
  location: string;
}
