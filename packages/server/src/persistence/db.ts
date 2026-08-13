import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { CharacterSheet } from "@adventure/shared";
import { fillMissingStats } from "../engine/character";
import { WorldState } from "../engine/world";

// DB_PATH overrides the on-disk location — used by the test suite to point at an isolated
// ":memory:" database instead of the real dev database (see vitest.config.ts).
const DATA_DIR = path.join(__dirname, "..", "..", "data");
const dbPath = process.env.DB_PATH ?? path.join(DATA_DIR, "adventure.sqlite");
if (!process.env.DB_PATH) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(dbPath);

const DEFAULT_HEALTH = 80;

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    username TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    attributes TEXT NOT NULL,
    skills TEXT NOT NULL,
    inventory TEXT NOT NULL,
    location TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    health INTEGER NOT NULL DEFAULT ${DEFAULT_HEALTH},
    max_health INTEGER NOT NULL DEFAULT ${DEFAULT_HEALTH},
    status_effects TEXT NOT NULL DEFAULT '[]',
    consumed_permanent_boosts TEXT NOT NULL DEFAULT '[]',
    skill_cooldowns TEXT NOT NULL DEFAULT '{}'
  )
`);

// Single-row table (id is always 1) holding the World's live room/puzzle state — see
// engine/world.ts's WorldState. Separate from `accounts` since it isn't per-player.
db.exec(`
  CREATE TABLE IF NOT EXISTS world_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    unlocked_exits TEXT NOT NULL DEFAULT '[]',
    found_hidden_items TEXT NOT NULL DEFAULT '[]',
    items_by_room TEXT NOT NULL DEFAULT '{}',
    depleted_at TEXT NOT NULL DEFAULT '{}'
  )
`);

// Migrate databases created before these columns existed.
const accountColumns = db.prepare("PRAGMA table_info(accounts)").all() as { name: string }[];
const hasColumn = (name: string) => accountColumns.some((c) => c.name === name);
if (!hasColumn("is_admin")) {
  db.exec("ALTER TABLE accounts ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0");
}
if (!hasColumn("health")) {
  db.exec(`ALTER TABLE accounts ADD COLUMN health INTEGER NOT NULL DEFAULT ${DEFAULT_HEALTH}`);
}
if (!hasColumn("max_health")) {
  db.exec(`ALTER TABLE accounts ADD COLUMN max_health INTEGER NOT NULL DEFAULT ${DEFAULT_HEALTH}`);
}
if (!hasColumn("status_effects")) {
  db.exec(`ALTER TABLE accounts ADD COLUMN status_effects TEXT NOT NULL DEFAULT '[]'`);
}
if (!hasColumn("consumed_permanent_boosts")) {
  db.exec(`ALTER TABLE accounts ADD COLUMN consumed_permanent_boosts TEXT NOT NULL DEFAULT '[]'`);
}
if (!hasColumn("skill_cooldowns")) {
  db.exec(`ALTER TABLE accounts ADD COLUMN skill_cooldowns TEXT NOT NULL DEFAULT '{}'`);
}

interface AccountRow {
  username: string;
  password_hash: string;
  attributes: string;
  skills: string;
  inventory: string;
  location: string;
  is_admin: number;
  health: number;
  max_health: number;
  status_effects: string;
  consumed_permanent_boosts: string;
  skill_cooldowns: string;
}

export interface Account {
  username: string;
  passwordHash: string;
  sheet: CharacterSheet;
  isAdmin: boolean;
}

function rowToAccount(row: AccountRow): Account {
  // Backfills any attribute/skill added after this row was originally saved — see
  // fillMissingStats for why that's needed rather than trusting the JSON as-is.
  const { attributes, skills } = fillMissingStats(JSON.parse(row.attributes), JSON.parse(row.skills));
  return {
    username: row.username,
    passwordHash: row.password_hash,
    sheet: {
      username: row.username,
      attributes,
      skills,
      inventory: JSON.parse(row.inventory),
      location: row.location,
      health: row.health,
      maxHealth: row.max_health,
      statusEffects: JSON.parse(row.status_effects),
      consumedPermanentBoosts: JSON.parse(row.consumed_permanent_boosts),
      skillCooldowns: JSON.parse(row.skill_cooldowns),
    },
    isAdmin: !!row.is_admin,
  };
}

export function getAccount(username: string): Account | undefined {
  const row = db.prepare("SELECT * FROM accounts WHERE username = ?").get(username) as
    | AccountRow
    | undefined;
  return row ? rowToAccount(row) : undefined;
}

export function createAccount(
  username: string,
  passwordHash: string,
  sheet: CharacterSheet,
  isAdmin = false,
): void {
  db.prepare(
    `INSERT INTO accounts
       (username, password_hash, attributes, skills, inventory, location, is_admin, health, max_health, status_effects, consumed_permanent_boosts, skill_cooldowns)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    username,
    passwordHash,
    JSON.stringify(sheet.attributes),
    JSON.stringify(sheet.skills),
    JSON.stringify(sheet.inventory),
    sheet.location,
    isAdmin ? 1 : 0,
    sheet.health,
    sheet.maxHealth,
    JSON.stringify(sheet.statusEffects),
    JSON.stringify(sheet.consumedPermanentBoosts),
    JSON.stringify(sheet.skillCooldowns),
  );
}

export function setAdminFlag(username: string, isAdmin: boolean): void {
  db.prepare("UPDATE accounts SET is_admin = ? WHERE username = ?").run(isAdmin ? 1 : 0, username);
}

export function setPasswordHash(username: string, passwordHash: string): void {
  db.prepare("UPDATE accounts SET password_hash = ? WHERE username = ?").run(passwordHash, username);
}

interface WorldStateRow {
  unlocked_exits: string;
  found_hidden_items: string;
  items_by_room: string;
  depleted_at: string;
}

/** Returns undefined until the first `saveWorldState` call — e.g. a brand-new database. */
export function loadWorldState(): WorldState | undefined {
  const row = db.prepare("SELECT * FROM world_state WHERE id = 1").get() as WorldStateRow | undefined;
  if (!row) return undefined;
  return {
    unlockedExits: JSON.parse(row.unlocked_exits),
    foundHiddenItems: JSON.parse(row.found_hidden_items),
    itemsByRoom: JSON.parse(row.items_by_room),
    depletedAt: JSON.parse(row.depleted_at),
  };
}

export function saveWorldState(state: WorldState): void {
  db.prepare(
    `INSERT INTO world_state (id, unlocked_exits, found_hidden_items, items_by_room, depleted_at)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       unlocked_exits = excluded.unlocked_exits,
       found_hidden_items = excluded.found_hidden_items,
       items_by_room = excluded.items_by_room,
       depleted_at = excluded.depleted_at`,
  ).run(
    JSON.stringify(state.unlockedExits),
    JSON.stringify(state.foundHiddenItems),
    JSON.stringify(state.itemsByRoom),
    JSON.stringify(state.depletedAt),
  );
}

export function saveCharacter(sheet: CharacterSheet): void {
  db.prepare(
    `UPDATE accounts
     SET attributes = ?, skills = ?, inventory = ?, location = ?, health = ?, max_health = ?, status_effects = ?, consumed_permanent_boosts = ?, skill_cooldowns = ?
     WHERE username = ?`,
  ).run(
    JSON.stringify(sheet.attributes),
    JSON.stringify(sheet.skills),
    JSON.stringify(sheet.inventory),
    sheet.location,
    sheet.health,
    sheet.maxHealth,
    JSON.stringify(sheet.statusEffects),
    JSON.stringify(sheet.consumedPermanentBoosts),
    JSON.stringify(sheet.skillCooldowns),
    sheet.username,
  );
}
