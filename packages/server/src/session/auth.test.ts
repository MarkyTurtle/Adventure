import { describe, expect, it } from "vitest";
import { authenticate, changePassword } from "./auth";

// Each test uses its own username: the in-memory DB (see vitest.config.ts) is shared across
// tests within this file, so distinct usernames keep tests independent of each other.

describe("authenticate", () => {
  it("auto-registers a brand new username on first login", () => {
    const result = authenticate("newplayer", "hunter2");
    expect(result.ok).toBe(true);
    expect(result.sheet?.username).toBe("newplayer");
    expect(result.isAdmin).toBe(false);
  });

  it("logs an existing account back in with the correct password", () => {
    authenticate("returningplayer", "hunter2");
    const result = authenticate("returningplayer", "hunter2");
    expect(result.ok).toBe(true);
  });

  it("rejects an existing account with the wrong password", () => {
    authenticate("wrongpassplayer", "hunter2");
    const result = authenticate("wrongpassplayer", "nope");
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/incorrect password/i);
  });

  it("persists the same character across logins rather than re-rolling it", () => {
    const first = authenticate("persistplayer", "hunter2");
    const second = authenticate("persistplayer", "hunter2");
    expect(second.sheet?.attributes).toEqual(first.sheet?.attributes);
  });

  it("rejects usernames that are too short or contain invalid characters", () => {
    expect(authenticate("ab", "hunter2").ok).toBe(false);
    expect(authenticate("bad name!", "hunter2").ok).toBe(false);
  });

  it("rejects passwords shorter than the minimum length", () => {
    const result = authenticate("shortpassplayer", "abc");
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/at least 4 characters/i);
  });
});

describe("changePassword", () => {
  it("updates the password so the old one stops working and the new one logs in", () => {
    authenticate("changerplayer", "oldpass");
    const result = changePassword("changerplayer", "oldpass", "newpass");
    expect(result.ok).toBe(true);

    expect(authenticate("changerplayer", "oldpass").ok).toBe(false);
    expect(authenticate("changerplayer", "newpass").ok).toBe(true);
  });

  it("rejects the wrong current password", () => {
    authenticate("changerplayer2", "oldpass");
    const result = changePassword("changerplayer2", "wrongcurrent", "newpass");
    expect(result.ok).toBe(false);
  });

  it("rejects an account that doesn't exist", () => {
    const result = changePassword("nosuchplayer", "whatever", "newpass");
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/no such account/i);
  });
});
