import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { segmentThumbFrame } from "./motion";

describe("segmentThumbFrame", () => {
  it("spans one equal slot per option using percentage geometry", () => {
    expect(segmentThumbFrame(0, 3)).toEqual({
      visible: true,
      width: "calc(100% / 3)",
      transform: "translateX(0%)",
    });
    expect(segmentThumbFrame(2, 3).transform).toBe("translateX(200%)");
  });

  it("clamps an out-of-range index instead of letting the thumb escape", () => {
    expect(segmentThumbFrame(9, 4).transform).toBe("translateX(300%)");
    expect(segmentThumbFrame(-2, 4).transform).toBe("translateX(0%)");
  });

  it("recovers from a non-finite index", () => {
    expect(segmentThumbFrame(Number.NaN, 3).transform).toBe("translateX(0%)");
    expect(segmentThumbFrame(Number.POSITIVE_INFINITY, 3).transform).toBe(
      "translateX(0%)",
    );
  });

  it("hides the thumb when there are no options", () => {
    expect(segmentThumbFrame(0, 0).visible).toBe(false);
    expect(segmentThumbFrame(0, Number.NaN).visible).toBe(false);
    expect(segmentThumbFrame(0, -1).visible).toBe(false);
  });
});

describe("motion accessibility contract", () => {
  const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

  it("disables the new entrance utilities under reduced motion", () => {
    const reduced = css.slice(css.indexOf("prefers-reduced-motion: reduce"));
    for (const utility of [
      ".animate-slide-up",
      ".animate-selection",
      ".animate-rise",
      ".animate-check",
    ]) {
      expect(reduced).toContain(utility);
    }
  });

  it("keeps the segmented thumb static under reduced motion", () => {
    expect(css).toContain(".segmented-thumb");
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*\.segmented-thumb[\s\S]*transition: none/,
    );
  });

  it("defines press feedback and drops entrance transforms", () => {
    expect(css).toContain(".tap:active:not(:disabled)");
    expect(css).toContain("scale: 0.96");
    expect(css).toMatch(
      /@utility animate-slide-up \{[\s\S]*?backwards\s*;/,
    );
  });
});
