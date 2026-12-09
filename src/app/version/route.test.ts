import { describe, expect, it } from "vitest";
import { GET } from "@/app/version/route";

describe("build-version endpoint", () => {
  it("returns only a non-empty build id", async () => {
    const response = GET();
    const body = (await response.json()) as { buildId?: unknown };

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(Object.keys(body)).toEqual(["buildId"]);
    expect(typeof body.buildId).toBe("string");
    expect(String(body.buildId).length).toBeGreaterThan(0);
  });
});
