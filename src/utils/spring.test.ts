import { describe, expect, it } from "vitest";
import {
  dampingRatio,
  isSettled,
  stepSpring,
  type SpringConfig,
  type SpringState,
} from "./spring";

const FRAME = 1 / 60;

/** Run a spring for `seconds` and return every intermediate value. */
function run(
  state: SpringState,
  target: number,
  config: SpringConfig,
  seconds: number,
): { state: SpringState; values: number[] } {
  let current = state;
  const frames = Math.round(seconds / FRAME);
  const values: number[] = [current.value];
  for (let i = 0; i < frames; i += 1) {
    current = stepSpring(current, target, config, FRAME);
    values.push(current.value);
  }
  return { state: current, values };
}

const DOCK_WIDTH: SpringConfig = { stiffness: 300, damping: 27 };

describe("stepSpring", () => {
  it("converges to the target and settles within a second", () => {
    const { state } = run({ value: 0, velocity: 0 }, 1, DOCK_WIDTH, 1.2);
    expect(state.value).toBeCloseTo(1, 3);
    expect(isSettled(state, 1)).toBe(true);
  });

  it("overshoots slightly when underdamped, and never cartoonishly", () => {
    const { values } = run({ value: 0, velocity: 0 }, 1, DOCK_WIDTH, 1);
    const peak = Math.max(...values);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.04);
  });

  it("does not overshoot when critically damped", () => {
    const critical: SpringConfig = {
      stiffness: 420,
      damping: 2 * Math.sqrt(420),
    };
    const { values } = run({ value: 0, velocity: 0 }, 1, critical, 1);
    expect(Math.max(...values)).toBeLessThanOrEqual(1.0005);
  });

  it("keeps position and velocity across a retarget", () => {
    const incoming = run({ value: 0, velocity: 0 }, 1, DOCK_WIDTH, 0.1).state;
    expect(incoming.velocity).toBeGreaterThan(0);

    // Retarget mid-flight; the next frame must still travel forward rather
    // than snapping or restarting from rest.
    const next = stepSpring(incoming, 0, DOCK_WIDTH, FRAME);
    expect(next.value).toBeGreaterThan(incoming.value);
    expect(next.velocity).toBeLessThan(incoming.velocity);

    // Position is continuous: the frame still travels forward from where it
    // was (no snap to the new target, no restart from rest), decelerating
    // because the target is now behind it.
    const travel = next.value - incoming.value;
    expect(travel).toBeGreaterThan(0.01);
    expect(travel).toBeLessThan(0.1);
    expect(next.velocity).toBeGreaterThan(0);
  });

  it("does not clip velocity on a long frame gap", () => {
    const moving: SpringState = { value: 0, velocity: 5 };
    const frame = stepSpring(moving, 1, DOCK_WIDTH, 0.032);
    const backgrounded = stepSpring(moving, 1, DOCK_WIDTH, 10);

    // A ten-second gap is treated as one frame of work, not extrapolated and
    // not zeroed out.
    expect(backgrounded).toEqual(frame);
  });

  it("recovers from a non-finite state instead of writing NaN to CSS", () => {
    const next = stepSpring(
      { value: Number.NaN, velocity: Number.POSITIVE_INFINITY },
      1,
      DOCK_WIDTH,
      FRAME,
    );
    expect(next).toEqual({ value: 1, velocity: 0 });
  });

  it("treats a negative or missing delta as no movement", () => {
    const state: SpringState = { value: 0.25, velocity: 2 };
    expect(stepSpring(state, 1, DOCK_WIDTH, -1)).toEqual(state);
    expect(stepSpring(state, 1, DOCK_WIDTH, 0)).toEqual(state);
  });
});

describe("isSettled", () => {
  it("stops only when both distance and velocity are inside the threshold", () => {
    expect(isSettled({ value: 0.999, velocity: 0 }, 1)).toBe(true);
    expect(isSettled({ value: 1.05, velocity: 0 }, 1)).toBe(false);
    expect(isSettled({ value: 1, velocity: 0.5 }, 1)).toBe(false);
  });
});

describe("dampingRatio", () => {
  it("reports the dock tuning as underdamped but close to critical", () => {
    const ratio = dampingRatio(DOCK_WIDTH);
    expect(ratio).toBeGreaterThan(0.75);
    expect(ratio).toBeLessThan(0.8);
    expect(dampingRatio({ stiffness: 420, damping: 41 })).toBeCloseTo(1, 2);
  });
});
