import { RoomDefinition } from "@adventure/shared";

export const START_ROOM_ID = "clearing";

export const ROOMS: RoomDefinition[] = [
  {
    id: "clearing",
    name: "Forest Clearing",
    description:
      "A clearing at the end of a dirt road. An old ranger cabin stands to the north, and the ground " +
      "drops away into a rocky sinkhole underfoot.",
    exits: { north: "cabin", down: "sinkhole" },
  },
  {
    id: "cabin",
    name: "Old Ranger Cabin",
    description: "A one-room cabin, long abandoned. A workbench along one wall still holds a few tools.",
    exits: { south: "clearing" },
    startingItems: [{ itemId: "lantern", quantity: 1 }],
  },
  {
    id: "sinkhole",
    name: "Rocky Sinkhole",
    description: "Broken rock slopes down into darkness below. Daylight still reaches this far.",
    exits: { up: "clearing", down: "debris_room" },
  },
  {
    id: "debris_room",
    name: "Debris-Choked Passage",
    description: "A low passage half-blocked by fallen rock. Something metallic glints among the debris.",
    exits: { up: "sinkhole", north: "winding_passage" },
    startingItems: [{ itemId: "rusty_knife", quantity: 1, respawnIntervalMs: 5 * 60_000 }],
  },
  {
    id: "winding_passage",
    name: "Winding Passage",
    description:
      "The passage bends back on itself repeatedly. A tight crack drops away underfoot, and a wider " +
      "way continues east.",
    exits: { south: "debris_room", east: "dusty_hall", down: "tight_crack" },
  },
  {
    id: "tight_crack",
    name: "Tight Crack",
    description: "A narrow fissure in the rock, barely wide enough to squeeze through.",
    exits: { up: "winding_passage", down: "stream_bank" },
    dark: true,
  },
  {
    id: "stream_bank",
    name: "Underground Stream Bank",
    description: "A cold underground stream cuts across the passage here. Something glints in the shallows.",
    exits: { up: "tight_crack", west: "stream_ford" },
    dark: true,
    startingItems: [{ itemId: "silver_coin", quantity: 1, respawnIntervalMs: 3 * 60_000 }],
  },
  {
    id: "stream_ford",
    name: "Stream Ford",
    description: "The stream runs faster and deeper here, but a shallow ford looks crossable.",
    exits: { east: "stream_bank", north: "crystal_grotto" },
    dark: true,
  },
  {
    id: "crystal_grotto",
    name: "Crystal Grotto",
    description: "A small grotto lined with pale crystal. It's the kind of place you'd remember forever.",
    exits: { south: "stream_ford" },
    startingItems: [{ itemId: "quartz_geode", quantity: 1 }],
  },
  {
    id: "dusty_hall",
    name: "Dusty Hall",
    description:
      "A broad hall, floor thick with undisturbed dust. A steep rock face rises to the north, and the " +
      "passage continues east and west.",
    exits: { west: "winding_passage", north: "cliff_ledge", east: "echoing_chamber" },
  },
  {
    id: "cliff_ledge",
    name: "Cliff Ledge",
    description: "A narrow ledge partway up a rock face. Handholds continue upward if you're steady enough.",
    exits: { south: "dusty_hall", up: "high_gallery" },
  },
  {
    id: "high_gallery",
    name: "High Gallery",
    description: "A gallery overlooking the hall below. Old bones are scattered in an alcove to the north.",
    exits: { down: "cliff_ledge", north: "bone_room" },
    startingItems: [
      { itemId: "gold_locket", quantity: 1 },
      { itemId: "strength_tonic", quantity: 1 },
    ],
  },
  {
    id: "bone_room",
    name: "Room of Old Bones",
    description: "Bones, animal by the look of them, litter the floor. Someone — or something — denned here.",
    exits: { south: "high_gallery" },
  },
  {
    id: "echoing_chamber",
    name: "Echoing Chamber",
    description:
      "Every sound comes back to you here, doubled and strange. A shaft drops away into darkness to " +
      "the south.",
    exits: { west: "dusty_hall", down: "deep_shaft" },
  },
  {
    id: "deep_shaft",
    name: "Deep Shaft",
    description: "A vertical shaft, black as pitch below. The air moves, so it must lead somewhere.",
    exits: { up: "echoing_chamber", down: "lower_cavern" },
    dark: true,
  },
  {
    id: "lower_cavern",
    name: "Lower Cavern",
    description: "A wide, low cavern. An iron-bound door is set into the rock to the east.",
    exits: { up: "deep_shaft", east: "locked_door_area" },
  },
  {
    id: "locked_door_area",
    name: "Iron-Bound Door",
    description: "A heavy door, banded in rusted iron, blocks the way east.",
    exits: { west: "lower_cavern", east: "treasure_vault" },
  },
  {
    id: "treasure_vault",
    name: "Treasure Vault",
    description: "A small vault, untouched for who knows how long. Something golden catches the light.",
    exits: { west: "locked_door_area" },
    startingItems: [{ itemId: "golden_idol", quantity: 1 }],
  },
  {
    id: "secret_vault",
    name: "Secret Vault",
    description: "A hidden chamber that shouldn't exist. The walls hum faintly.",
    exits: {},
    startingItems: [{ itemId: "ancient_amulet", quantity: 1 }],
  },
];
