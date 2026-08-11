import bcrypt from "bcryptjs";
import { CharacterSheet } from "@adventure/shared";
import { createCharacterSheet } from "../engine/character";
import { createAccount, getAccount, setAdminFlag, setPasswordHash } from "../persistence/db";

export interface AuthResult {
  ok: boolean;
  message?: string;
  sheet?: CharacterSheet;
  isAdmin?: boolean;
}

export interface ChangePasswordOutcome {
  ok: boolean;
  message?: string;
}

const MIN_USERNAME_LENGTH = 3;
const MIN_PASSWORD_LENGTH = 4;
const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

/** Authenticates an existing account, or registers a new one on first login (hobby-project
 * simplicity — no separate signup flow). */
export function authenticate(username: string, password: string): AuthResult {
  const cleanUsername = username.trim();
  if (cleanUsername.length < MIN_USERNAME_LENGTH || !USERNAME_PATTERN.test(cleanUsername)) {
    return {
      ok: false,
      message: "Usernames must be at least 3 characters: letters, numbers, or underscore only.",
    };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: "Password must be at least 4 characters." };
  }

  const existing = getAccount(cleanUsername);
  if (existing) {
    if (!bcrypt.compareSync(password, existing.passwordHash)) {
      return { ok: false, message: "Incorrect password." };
    }
    return { ok: true, sheet: existing.sheet, isAdmin: existing.isAdmin };
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const sheet = createCharacterSheet(cleanUsername);
  createAccount(cleanUsername, passwordHash, sheet);
  return { ok: true, sheet, isAdmin: false };
}

/** Ensures an admin account exists on startup, so there's always a way to administer the game
 * (e.g. clearing stuck connections) even if every other account is locked out. Promotes the
 * account to admin if it already exists but leaves its password untouched. */
export function ensureDefaultAdmin(username: string, password: string): void {
  const existing = getAccount(username);
  if (existing) {
    if (!existing.isAdmin) setAdminFlag(username, true);
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const sheet = createCharacterSheet(username);
  createAccount(username, passwordHash, sheet, true);
}

export function changePassword(
  username: string,
  currentPassword: string,
  newPassword: string,
): ChangePasswordOutcome {
  const cleanUsername = username.trim();
  const existing = getAccount(cleanUsername);
  if (!existing) {
    return { ok: false, message: "No such account." };
  }
  if (!bcrypt.compareSync(currentPassword, existing.passwordHash)) {
    return { ok: false, message: "Current password is incorrect." };
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: "New password must be at least 4 characters." };
  }

  setPasswordHash(cleanUsername, bcrypt.hashSync(newPassword, 10));
  return { ok: true };
}
