import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isUserAllowed } from "./allowlist";

describe("isUserAllowed", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("allows everyone when both allowlists are unset (local dev)", () => {
    expect(isUserAllowed({ id: "anyone", email: "any@example.com" })).toBe(true);
    expect(console.warn).toHaveBeenCalled();
  });

  it("matches by user id", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1, user-2");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    expect(isUserAllowed({ id: "user-2", email: "other@example.com" })).toBe(true);
    expect(isUserAllowed({ id: "user-3", email: "other@example.com" })).toBe(false);
  });

  it("matches by email case-insensitively", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "");
    vi.stubEnv("ALLOWED_USER_EMAILS", "Owner@Example.com");
    expect(isUserAllowed({ id: "u1", email: "owner@example.COM" })).toBe(true);
    expect(isUserAllowed({ id: "u1", email: "someone@example.com" })).toBe(false);
  });

  it("rejects a user with no email when only an email allowlist is set", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "");
    vi.stubEnv("ALLOWED_USER_EMAILS", "owner@example.com");
    expect(isUserAllowed({ id: "u1", email: null })).toBe(false);
    expect(isUserAllowed({ id: "u1" })).toBe(false);
  });

  it("accepts an id match even when the email does not match", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "owner@example.com");
    expect(isUserAllowed({ id: "user-1", email: "wrong@example.com" })).toBe(true);
  });

  it("does not treat a partial id or email as a match", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "owner@example.com");
    expect(isUserAllowed({ id: "user-10", email: "owner@example.com.evil" })).toBe(false);
  });
});
