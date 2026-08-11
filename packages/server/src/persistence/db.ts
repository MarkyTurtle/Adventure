import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { CharacterSheet } from "@adventure/shared";

// DB_PATH overrides the on-disk location — used by the test suite to point at an isolated
// ":memory:" database instead of the real dev database (see vitest.config.ts).
const DATA_DIR = path.join(__dirname, "..", "..", "data");
const dbPath = process.env.DB_PATH ?? path.join(DATA_DIR, "adventure.sqlite");
if (!process.env.DB_PATH) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    username TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    attributes TEXT NOT NULL,
    skills TEXT NOT NULL,
    inventory TEXT NOT NULL,
    location TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0
  )
`);

// Migrate databases created before is_admin existed.
const accountColumns = db.prepare("PRAGMA table_info(accounts)").all() as { name: string }[];
if (!accountColumns.some((c) => c.name === "is_admin")) {
  db.exec("ALTER TABLE accounts ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0");
}

interface AccountRow {
  username: string;
  password_hash: string;
  attributes: string;
  skills: string;
  inventory: string;
  location: string;
  is_admin: number;
}

export interface Account {
  username: string;
  passwordHash: string;
  sheet: CharacterSheet;
  isAdmin: boolean;
}

function rowToAccount(row: AccountRow): Account {
  return {
    username: row.username,
    passwordHash: row.password_hash,
    sheet: {
      username: row.username,
      attributes: JSON.parse(row.attributes),
      skills: JSON.parse(row.skills),
      inventory: JSON.parse(row.inventory),
      location: row.location,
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
    `INSERT INTO accounts (username, password_hash, attributes, skills, inventory, location, is_admin)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    username,
    passwordHash,
    JSON.stringify(sheet.attributes),
    JSON.stringify(sheet.skills),
    JSON.stringify(sheet.inventory),
    sheet.location,
    isAdmin ? 1 : 0,
  );
}

export function setAdminFlag(username: string, isAdmin: boolean): void {
  db.prepare("UPDATE accounts SET is_admin = ? WHERE username = ?").run(isAdmin ? 1 : 0, username);
}

export function setPasswordHash(username: string, passwordHash: string): void {
  db.prepare("UPDATE accounts SET password_hash = ? WHERE username = ?").run(passwordHash, username);
}

export function saveCharacter(sheet: CharacterSheet): void {
  db.prepare(
    `UPDATE accounts SET attributes = ?, skills = ?, inventory = ?, location = ? WHERE username = ?`,
  ).run(
    JSON.stringify(sheet.attributes),
    JSON.stringify(sheet.skills),
    JSON.stringify(sheet.inventory),
    sheet.location,
    sheet.username,
  );
}
