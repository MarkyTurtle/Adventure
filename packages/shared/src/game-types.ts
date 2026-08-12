export type AttributeName =
  | "strength"
  | "perception"
  | "luck"
  | "wits"
  | "armour"
  | "agility"
  | "constitution"
  | "charisma"
  | "intelligence";

export type SkillName =
  | "climbing"
  | "spelunking"
  | "searching"
  | "magicWords"
  | "healing"
  | "defense"
  | "attack"
  | "magic"
  | "theft";

export type Attributes = Record<AttributeName, number>;

export type Skills = Record<SkillName, number>;

export const ATTRIBUTE_NAMES: AttributeName[] = [
  "strength",
  "perception",
  "luck",
  "wits",
  "armour",
  "agility",
  "constitution",
  "charisma",
  "intelligence",
];

/** Ordered thresholds mapping a numeric attribute value to a human-readable proficiency band.
 * Base rolls land in the 3-8 range (see `character.ts`), which spans Novice through
 * Journeyman here — Expert/Master/Legend are headroom for temporary buffs (status effects
 * can push an attribute above its rolled value) rather than something a fresh character
 * starts with. */
const ATTRIBUTE_BAND_THRESHOLDS: [min: number, label: string][] = [
  [0, "Novice"],
  [4, "Apprentice"],
  [6, "Competent"],
  [8, "Journeyman"],
  [10, "Expert"],
  [12, "Master"],
  [14, "Legend"],
];

export function attributeBand(value: number): string {
  let label = ATTRIBUTE_BAND_THRESHOLDS[0][1];
  for (const [min, bandLabel] of ATTRIBUTE_BAND_THRESHOLDS) {
    if (value < min) break;
    label = bandLabel;
  }
  return label;
}

export const SKILL_NAMES: SkillName[] = [
  "climbing",
  "spelunking",
  "searching",
  "magicWords",
  "healing",
  "defense",
  "attack",
  "magic",
  "theft",
];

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
  /** How quantities of this item are counted. Defaults to "count" when omitted. */
  unit?: "count" | "weight";
  /** Freeform label used when unit is "weight", e.g. "oz", "lbs". */
  unitLabel?: string;
  /** Relative worth, roughly 1-100. Used e.g. to gate what a theft attempt notices on another
   * player — pricier items require more perception/skill to spot. Defaults to 0 (always noticed)
   * when omitted. */
  value?: number;
  /** Triggers whenever this item enters a player's inventory (take/steal/plant): a temporary
   * attribute modifier — positive amount is a boon, negative is a curse. */
  onPickupEffect?: {
    attribute: AttributeName;
    amount: number;
    durationMs: number;
    /** Shown in the status-effect list; defaults to the item's name. */
    label?: string;
  };
}

export interface ItemStack {
  itemId: string;
  quantity: number;
}

export interface RoomItemStock extends ItemStack {
  /** If set, this stock tops back up to `quantity` this many ms after being depleted below it. */
  respawnIntervalMs?: number;
}

export interface RoomDefinition {
  id: string;
  name: string;
  description: string;
  exits: Partial<Record<Direction, string>>;
  dark?: boolean;
  /** Item stock initially placed in this room. */
  startingItems?: RoomItemStock[];
}

export interface ItemSummary {
  id: string;
  name: string;
  quantity: number;
  /** Fully formatted display text, e.g. "3x rusty knife" or "12 oz of gold dust". */
  label: string;
}

export function formatStackLabel(item: ItemDefinition, quantity: number): string {
  if (item.unit === "weight") return `${quantity} ${item.unitLabel ?? "units"} of ${item.name}`;
  return quantity === 1 ? item.name : `${quantity}x ${item.name}`;
}

export interface RoomView {
  id: string;
  name: string;
  description: string;
  exits: Direction[];
  dark: boolean;
}

/** A temporary attribute modifier — positive amount is a buff, negative is a curse/wound.
 * Expires on its own (checked lazily wherever effects are read) rather than being ticked down. */
export interface StatusEffect {
  id: string;
  attribute: AttributeName;
  amount: number;
  expiresAt: number;
  label: string;
}

export interface CharacterSheet {
  username: string;
  attributes: Attributes;
  skills: Skills;
  inventory: ItemStack[];
  location: string;
  health: number;
  maxHealth: number;
  statusEffects: StatusEffect[];
}
