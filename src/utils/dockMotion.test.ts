import { describe, expect, it } from "vitest";
import {
  MAX_INDICATOR_STRETCH,
  MATERIAL_OVERSHOOT,
  MIN_HEIGHT_RATIO,
  NAV_HEIGHT,
  NAV_MIN_HEIGHT,
  SCROLL_DOWN,
  SCROLL_IDLE_MS,
  SCROLL_UP,
  TOP_ZONE,
  deriveIndicatorFrame,
  deriveScaleFrame,
  resolveIndicatorEntry,
  resolveScroll,
} from "./dockMotion";

const RATIO = 0.72;
const SLOT = 71.6;
const PILL = 56;
const NAV = 358;
const MID = 2;

describe("deriveScaleFrame", () => {
  it("is exactly the resting frame at rest", () => {
    expect(deriveScaleFrame(0, 0, RATIO, 0)).toEqual({
      sx: 1,
      sy: 1,
      mx: 1,
      my: 1,
      shift: 0,
    });
  });

  it("reaches the minimised floor on both axes", () => {
    const frame = deriveScaleFrame(1, 1, RATIO, -(1 - RATIO));
    expect(frame.sx).toBeCloseTo(RATIO, 6);
    expect(frame.mx).toBeCloseTo(RATIO, 6);
    expect(frame.sy).toBeCloseTo(NAV_MIN_HEIGHT / NAV_HEIGHT, 6);
    expect(frame.my).toBeCloseTo(MIN_HEIGHT_RATIO, 6);
    expect(frame.shift).toBeCloseTo(RATIO - 1, 6);
  });

  it("lets the material overshoot the resting size but keeps interaction clamped", () => {
    // A spring releasing from minimised can swing past 1. The interaction
    // layer must stop at 1 so hit boxes never grow; the material may bulge.
    const frame = deriveScaleFrame(-0.05, -0.05, RATIO, 0);
    expect(frame.sx).toBe(1);
    expect(frame.sy).toBe(1);
    expect(frame.mx).toBeGreaterThan(1);
    expect(frame.mx).toBeLessThanOrEqual(1 + MATERIAL_OVERSHOOT);
    expect(frame.my).toBeGreaterThan(1);
    expect(frame.my).toBeLessThanOrEqual(1 + MATERIAL_OVERSHOOT);
    expect(frame.shift).toBe(0);
  });

  it("never lets the material shrink below the interaction floor", () => {
    // A spring overshooting the minimised end must not make the capsule
    // narrower than the 44px hit targets it covers.
    const frame = deriveScaleFrame(1.05, 1.05, RATIO, -(1 - RATIO) - 0.05);
    expect(frame.sx).toBeCloseTo(RATIO, 6);
    expect(frame.mx).toBeCloseTo(RATIO, 6);
    expect(frame.sy).toBeCloseTo(MIN_HEIGHT_RATIO, 6);
    expect(frame.my).toBeCloseTo(MIN_HEIGHT_RATIO, 6);
    expect(frame.shift).toBeCloseTo(RATIO - 1, 6);
  });

  it("clamps shift so adjacent hit boxes can never overlap", () => {
    // More negative than the exact contraction would pull cells together.
    const tooFar = deriveScaleFrame(1, 1, RATIO, -0.5);
    expect(tooFar.shift).toBeCloseTo(RATIO - 1, 6);

    // A lagging shift is safe: it leaves a small positive gap.
    const lagging = deriveScaleFrame(1, 1, RATIO, -0.1);
    expect(lagging.shift).toBeCloseTo(-0.1, 6);

    // The shift is never positive, even if its spring overshoots.
    const positive = deriveScaleFrame(0, 0, RATIO, 0.2);
    expect(positive.shift).toBe(0);
  });

  it("recovers from non-finite inputs instead of writing NaN", () => {
    const frame = deriveScaleFrame(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, Number.NaN);
    expect(frame).toEqual({ sx: 1, sy: 1, mx: 1, my: 1, shift: 0 });
  });
});

describe("deriveIndicatorFrame", () => {
  it("is a centred, unstretched pill at rest", () => {
    const frame = deriveIndicatorFrame({
      lead: 2,
      trail: 2,
      slotWidth: SLOT,
      pillWidth: PILL,
      materialScaleX: 1,
      navWidth: NAV,
      shift: 0,
      mid: MID,
    });
    expect(frame.ind).toBe(2);
    expect(frame.stretch).toBe(1);
    expect(frame.widthPx).toBeCloseTo(PILL, 6);
    expect(frame.centerPx).toBeCloseTo(SLOT * 2.5, 6);
    expect(frame.leftPx).toBeCloseTo(SLOT * 2.5 - PILL / 2, 6);
    expect(frame.rightPx).toBeCloseTo(SLOT * 2.5 + PILL / 2, 6);
  });

  it("turns a lead/trail separation into a restrained stretch", () => {
    const frame = deriveIndicatorFrame({
      lead: 2.05,
      trail: 2,
      slotWidth: SLOT,
      pillWidth: PILL,
      materialScaleX: 1,
      navWidth: NAV,
      shift: 0,
      mid: MID,
    });
    // span = 0.05 * 0.35 = 0.0175 slots -> 0.0175 * 71.6 / 56 = 2.24%.
    expect(frame.stretch).toBeCloseTo(1.022375, 5);
    expect(frame.stretch).toBeLessThanOrEqual(1 + MAX_INDICATOR_STRETCH);
    expect(frame.widthPx).toBeGreaterThan(PILL);
    expect(frame.leftPx).toBeLessThan(frame.centerPx);
    expect(frame.rightPx).toBeGreaterThan(frame.centerPx);
  });

  it("caps the stretch instead of becoming a cartoonish ellipse", () => {
    const frame = deriveIndicatorFrame({
      lead: 3,
      trail: 2,
      slotWidth: SLOT,
      pillWidth: PILL,
      materialScaleX: 1,
      navWidth: NAV,
      shift: 0,
      mid: MID,
    });
    expect(frame.stretch).toBeCloseTo(1 + MAX_INDICATOR_STRETCH, 6);
  });

  it("is direction-symmetric and continuous through a reversal", () => {
    const base = {
      slotWidth: SLOT,
      pillWidth: PILL,
      materialScaleX: 1,
      navWidth: NAV,
      shift: 0,
      mid: MID,
    };
    const right = deriveIndicatorFrame({ ...base, lead: 2.1, trail: 2 });
    const left = deriveIndicatorFrame({ ...base, lead: 2, trail: 2.1 });
    expect(right.ind).toBeCloseTo(left.ind, 6);
    expect(right.stretch).toBeCloseTo(left.stretch, 6);
    expect(right.widthPx).toBeCloseTo(left.widthPx, 6);

    // At the crossing the width is exactly the resting width; it never
    // collapses or inverts on either side of the crossing.
    const crossing = deriveIndicatorFrame({ ...base, lead: 2, trail: 2 });
    expect(crossing.stretch).toBe(1);
    expect(crossing.widthPx).toBeCloseTo(PILL, 6);
    expect(crossing.leftPx).toBeLessThan(crossing.rightPx);
  });

  it("keeps the pill inside the capsule at the narrowest edge slot", () => {
    // 320px viewport: 288px nav, 57.6px slots, a 56px pill leaves almost no
    // room. Even with the material at its overshoot limit the pill must stay
    // inside the nav; the stretch is allowed to stay at 1 rather than overflow.
    const slot = 57.6;
    const nav = 288;
    const frame = deriveIndicatorFrame({
      lead: 0.2,
      trail: 0,
      slotWidth: slot,
      pillWidth: PILL,
      materialScaleX: 1 + MATERIAL_OVERSHOOT,
      navWidth: nav,
      shift: 0,
      mid: 2,
    });
    expect(frame.stretch).toBeGreaterThanOrEqual(1);
    expect(frame.stretch).toBeLessThanOrEqual(1 + MAX_INDICATOR_STRETCH);
    expect(frame.leftPx).toBeGreaterThanOrEqual(0);
    expect(frame.rightPx).toBeLessThanOrEqual(nav);
  });

  it("reduces a stretch that would leave a deliberately tight capsule", () => {
    // The clamp is a safety net for geometry narrower than any real viewport.
    const slot = 57.6;
    const nav = 58;
    const frame = deriveIndicatorFrame({
      lead: 0.02,
      trail: 0,
      slotWidth: slot,
      pillWidth: PILL,
      materialScaleX: 1,
      navWidth: nav,
      shift: 0,
      mid: 2,
    });
    const desired = 1 + 0.02 * 0.35 * slot / PILL;
    expect(frame.stretch).toBeLessThan(desired);
    expect(frame.stretch).toBeGreaterThanOrEqual(1);
    expect(frame.leftPx).toBeGreaterThanOrEqual(0);
    expect(frame.rightPx).toBeLessThanOrEqual(nav);
  });

  it("scales the pill with the material without double-applying stretch", () => {
    const frame = deriveIndicatorFrame({
      lead: 2.05,
      trail: 2,
      slotWidth: SLOT,
      pillWidth: PILL,
      materialScaleX: 0.72,
      navWidth: NAV,
      shift: 0,
      mid: MID,
    });
    // Width is base * material * stretch exactly once.
    expect(frame.widthPx).toBeCloseTo(PILL * 0.72 * frame.stretch, 6);
    expect(frame.stretch).toBeCloseTo(1 + (0.0175 * SLOT) / (PILL * 0.72), 6);
  });

  it("never collapses or inverts for any lead/trail combination", () => {
    for (let lead = 0; lead <= 4; lead += 0.25) {
      for (let trail = 0; trail <= 4; trail += 0.25) {
        const frame = deriveIndicatorFrame({
          lead,
          trail,
          slotWidth: SLOT,
          pillWidth: PILL,
          materialScaleX: 1,
          navWidth: NAV,
          shift: -0.28,
          mid: MID,
        });
        expect(frame.stretch).toBeGreaterThanOrEqual(1);
        expect(frame.stretch).toBeLessThanOrEqual(1 + MAX_INDICATOR_STRETCH + 1e-9);
        expect(frame.widthPx).toBeGreaterThanOrEqual(PILL);
        expect(frame.leftPx).toBeLessThan(frame.rightPx);
      }
    }
  });

  it("recovers from degenerate geometry instead of writing NaN", () => {
    const frame = deriveIndicatorFrame({
      lead: Number.NaN,
      trail: Number.POSITIVE_INFINITY,
      slotWidth: 0,
      pillWidth: 0,
      materialScaleX: 0,
      navWidth: 0,
      shift: Number.NaN,
      mid: 0,
    });
    for (const value of [frame.ind, frame.stretch, frame.centerPx, frame.widthPx]) {
      expect(Number.isFinite(value)).toBe(true);
    }
    expect(frame.stretch).toBeGreaterThanOrEqual(1);
  });
});

describe("resolveIndicatorEntry", () => {
  it("keeps spring travel between two dock destinations", () => {
    expect(resolveIndicatorEntry(4, 3)).toEqual({ target: 3, snap: false });
    expect(resolveIndicatorEntry(0, 4)).toEqual({ target: 4, snap: false });
    expect(resolveIndicatorEntry(2, 2)).toEqual({ target: 2, snap: false });
  });

  it("snaps to every slot when returning from a route with no active tab", () => {
    for (let slot = 0; slot < 5; slot += 1) {
      expect(resolveIndicatorEntry(-1, slot)).toEqual({
        target: slot,
        snap: true,
      });
    }
  });

  it("does not snap while the route has no dock destination", () => {
    expect(resolveIndicatorEntry(4, -1)).toEqual({ target: 0, snap: false });
    expect(resolveIndicatorEntry(-1, -1)).toEqual({ target: 0, snap: false });
  });

  it("recovers from non-finite input instead of writing NaN", () => {
    const entry = resolveIndicatorEntry(Number.NaN, Number.NaN);
    expect(entry).toEqual({ target: 0, snap: false });
  });
});

describe("resolveScroll", () => {
  const base = {
    y: 200,
    delta: 0,
    now: 1000,
    lastAt: 990,
    accumulated: 0,
    minimised: false,
    scrollable: true,
  };

  it("minimises after the down threshold on a scrollable page", () => {
    const decision = resolveScroll({ ...base, delta: SCROLL_DOWN });
    expect(decision.minimised).toBe(true);
    expect(decision.changed).toBe(true);
    expect(decision.accumulated).toBe(0);
  });

  it("does not minimise below the threshold", () => {
    const decision = resolveScroll({ ...base, delta: SCROLL_DOWN - 1 });
    expect(decision.minimised).toBe(false);
    expect(decision.changed).toBe(false);
    expect(decision.accumulated).toBe(SCROLL_DOWN - 1);
  });

  it("does not minimise near the top or on a short page", () => {
    expect(resolveScroll({ ...base, y: TOP_ZONE, delta: 40 }).minimised).toBe(false);
    expect(resolveScroll({ ...base, scrollable: false, delta: 40 }).minimised).toBe(false);
  });

  it("expands after the larger reverse threshold", () => {
    const minimised = { ...base, minimised: true, y: 600 };
    const below = resolveScroll({ ...minimised, delta: -(SCROLL_UP - 1) });
    expect(below.minimised).toBe(true);
    expect(below.changed).toBe(false);

    const crossed = resolveScroll({
      ...minimised,
      accumulated: below.accumulated,
      delta: -1,
      now: below.lastAt + 10,
    });
    expect(crossed.minimised).toBe(false);
    expect(crossed.changed).toBe(true);
  });

  it("resets accumulation when the scroll direction reverses", () => {
    const decision = resolveScroll({
      ...base,
      accumulated: 10,
      delta: -5,
    });
    expect(decision.accumulated).toBe(-5);
    expect(decision.minimised).toBe(false);
  });

  it("resets stale accumulation after an idle gap", () => {
    const decision = resolveScroll({
      ...base,
      now: 2000,
      lastAt: 2000 - SCROLL_IDLE_MS - 1,
      accumulated: 10,
      delta: 5,
    });
    expect(decision.accumulated).toBe(5);
  });

  it("always expands at the top", () => {
    const decision = resolveScroll({
      ...base,
      y: 0,
      delta: -10,
      minimised: true,
    });
    expect(decision.minimised).toBe(false);
    expect(decision.changed).toBe(true);
    expect(decision.accumulated).toBe(0);
  });

  it("does not re-trigger when already in the requested state", () => {
    const down = resolveScroll({ ...base, minimised: true, delta: 40 });
    expect(down.changed).toBe(false);
    expect(down.minimised).toBe(true);

    const up = resolveScroll({ ...base, minimised: false, delta: -40 });
    expect(up.changed).toBe(false);
    expect(up.minimised).toBe(false);
  });
});
