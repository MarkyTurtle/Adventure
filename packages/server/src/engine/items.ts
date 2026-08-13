import { ItemDefinition } from "@adventure/shared";

export const LIGHT_ITEM_ID = "lantern";

export const ITEMS: ItemDefinition[] = [
  {
    id: "lantern",
    name: "brass lantern",
    description: "A dented brass lantern. Its wick still holds oil enough to light dark places.",
    portable: true,
    value: 10,
  },
  {
    id: "rusty_knife",
    name: "rusty knife",
    description: "A short knife, more rust than blade at this point.",
    portable: true,
    value: 5,
  },
  {
    id: "silver_coin",
    name: "silver coin",
    description: "An old silver coin, green at the edges, worth something to the right buyer.",
    portable: true,
    value: 15,
  },
  {
    id: "quartz_geode",
    name: "quartz geode",
    description: "A fist-sized geode, cracked open to show a nest of clear quartz points.",
    portable: true,
    value: 25,
    onPickupEffect: { attribute: "perception", amount: 10, durationMs: 5 * 60_000, label: "the geode's clarity" },
  },
  {
    id: "gold_locket",
    name: "gold locket",
    description: "A small gold locket on a broken chain. It won't open.",
    portable: true,
    value: 45,
  },
  {
    id: "brass_key",
    name: "brass key",
    description: "A heavy brass key, half-hidden until you know where to look.",
    portable: true,
    value: 5,
  },
  {
    id: "golden_idol",
    name: "golden idol",
    description: "A squat golden idol, heavier than it looks. Clearly worth a fortune.",
    portable: true,
    value: 90,
  },
  {
    id: "ancient_amulet",
    name: "ancient amulet",
    description: "An amulet of a metal you don't recognize, warm to the touch.",
    portable: true,
    value: 70,
    onPickupEffect: { attribute: "luck", amount: -10, durationMs: 5 * 60_000, label: "the amulet's curse" },
  },
  {
    id: "strength_tonic",
    name: "strength tonic",
    description: "A small vial of thick, metallic-tasting liquid. It smells like it means business.",
    portable: true,
    value: 40,
    onPickupPermanentBoost: { attribute: "strength", amount: 15, label: "tonic" },
  },
];
