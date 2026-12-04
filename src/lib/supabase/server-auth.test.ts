import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("./server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

import {
  decideAuth,
  requireAllowedUser,
  requireAllowedUserForAction,
  type RequestAuth,
} from "./server-auth";

function authFor(user: { id: string; email?: string | null }): RequestAuth {
  return {
    supabase: {} as RequestAuth["supabase"],
    user: user as RequestAuth["user"],
  };
}

function mockAuthenticatedUser(
  user: { id: string; email?: string | null } | null,
) {
  mocks.createClient.mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
  });
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  mocks.createClient.mockReset();
  mocks.redirect.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("decideAuth", () => {
  it("treats a missing user as unauthenticated", () => {
    expect(decideAuth(null).status).toBe("unauthenticated");
  });

  it("allows an allowlisted user", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    expect(decideAuth(authFor({ id: "user-1" })).status).toBe("allowed");
  });

  it("blocks an authenticated but non-allowlisted user", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    expect(decideAuth(authFor({ id: "user-2" })).status).toBe("blocked");
  });

  it("fails open only when the allowlist is entirely unconfigured", () => {
    vi.stubEnv("ALLOWED_USER_IDS", "");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    expect(decideAuth(authFor({ id: "anyone" })).status).toBe("allowed");
  });
});

describe("requireAllowedUser (page/layout guard)", () => {
  it("redirects to /login when no user is present", async () => {
    mockAuthenticatedUser(null);

    await expect(requireAllowedUser()).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  it("fails closed to /login when session validation throws", async () => {
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockRejectedValue(new Error("refresh token is not valid")),
      },
    });

    await expect(requireAllowedUser()).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
  });

  it("redirects an authenticated but non-allowlisted user to /blocked", async () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    mockAuthenticatedUser({ id: "user-2", email: "other@example.com" });

    await expect(requireAllowedUser()).rejects.toThrow(
      "NEXT_REDIRECT:/blocked",
    );
  });

  it("returns the request client and user when allowed", async () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    mockAuthenticatedUser({ id: "user-1", email: "owner@example.com" });

    const auth = await requireAllowedUser();

    expect(auth.user.id).toBe("user-1");
    expect(auth.supabase).toBeDefined();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

describe("requireAllowedUserForAction (independent action guard)", () => {
  it("returns a typed failure when no user is present", async () => {
    mockAuthenticatedUser(null);

    const result = await requireAllowedUserForAction();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Not authenticated/);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("returns a typed failure for a blocked account", async () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    mockAuthenticatedUser({ id: "user-2" });

    const result = await requireAllowedUserForAction();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not authorised/);
  });

  it("fails closed when session validation throws", async () => {
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockRejectedValue(new Error("network down")),
      },
    });

    const result = await requireAllowedUserForAction();

    expect(result.ok).toBe(false);
  });

  it("returns the client and user for an allowed account", async () => {
    vi.stubEnv("ALLOWED_USER_IDS", "user-1");
    vi.stubEnv("ALLOWED_USER_EMAILS", "");
    mockAuthenticatedUser({ id: "user-1" });

    const result = await requireAllowedUserForAction();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.id).toBe("user-1");
      expect(result.supabase).toBeDefined();
    }
  });
});
