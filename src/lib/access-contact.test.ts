import { describe, expect, it } from "vitest";

import {
  accessContactLabel,
  resolveAccessContactUrl,
} from "./access-contact";

describe("resolveAccessContactUrl", () => {
  it("returns null when unset or blank", () => {
    expect(resolveAccessContactUrl(undefined)).toBeNull();
    expect(resolveAccessContactUrl(null)).toBeNull();
    expect(resolveAccessContactUrl("   ")).toBeNull();
  });

  it("accepts http, https and mailto destinations", () => {
    expect(resolveAccessContactUrl("https://example.com/access")).toBe(
      "https://example.com/access",
    );
    expect(resolveAccessContactUrl("http://example.com/access")).toBe(
      "http://example.com/access",
    );
    expect(resolveAccessContactUrl("mailto:owner@example.com")).toBe(
      "mailto:owner@example.com",
    );
  });

  it("rejects unsafe or malformed protocols", () => {
    expect(resolveAccessContactUrl("javascript:alert(1)")).toBeNull();
    expect(resolveAccessContactUrl("data:text/html,hello")).toBeNull();
    expect(resolveAccessContactUrl("ftp://example.com/file")).toBeNull();
    expect(resolveAccessContactUrl("not a url")).toBeNull();
  });

  it("trims surrounding whitespace", () => {
    expect(resolveAccessContactUrl("  https://example.com/access  ")).toBe(
      "https://example.com/access",
    );
  });
});

describe("accessContactLabel", () => {
  it("labels mailto and web destinations", () => {
    expect(accessContactLabel("mailto:owner@example.com")).toBe(
      "Email for access",
    );
    expect(accessContactLabel("https://example.com/access")).toBe(
      "Request access",
    );
  });
});
