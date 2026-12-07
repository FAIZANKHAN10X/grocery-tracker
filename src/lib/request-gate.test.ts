import { describe, expect, it } from "vitest";
import { createRequestGate } from "./request-gate";

describe("request gate", () => {
  it("accepts only the newest token", () => {
    const gate = createRequestGate();

    const first = gate.begin();
    const second = gate.begin();

    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
  });

  it("ignores a slow search response that arrives after a newer one", () => {
    const gate = createRequestGate();
    let shown = "";

    const slow = gate.begin();
    const fast = gate.begin();

    // Fast response lands first, slow response resolves last.
    if (gate.isCurrent(fast)) shown = "new results";
    if (gate.isCurrent(slow)) shown = "old results";

    expect(shown).toBe("new results");
  });
});
