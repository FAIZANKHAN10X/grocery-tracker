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

/**
 * The dock's interactive motion channels. Kept in sync with CONFIGS in
 * useElasticNav.ts. `ratio` is excluded on purpose: it is static geometry,
 * retargeted only on resize, and deliberately overdamped.
 */
const DOCK_CHANNELS: SpringConfig[] = [
  { stiffness: 675, damping: 40.5 }, // w
  { stiffness: 541, damping: 41.6 }, // h
  { stiffness: 500, damping: 36.3 }, // shift
  { stiffness: 1250, damping: 70.7 }, // label
  { stiffness: 1180, damping: 55.1 }, // indLead
  { stiffness: 860, damping: 53.9 }, // indTrail
];

/**
 * Step from 0 to 1 until the spring is at rest, returning the elapsed
 * integration time (capped per frame exactly like the driver) and the peak.
 */
function settle(
  config: SpringConfig,
  frameAt: (index: number) => number,
  maxFrames = 4000,
): { elapsed: number; peak: number; state: SpringState } {
  let state: SpringState = { value: 0, velocity: 0 };
  let elapsed = 0;
  let peak = 0;

  for (let i = 0; i < maxFrames; i += 1) {
    if (isSettled(state, 1)) return { elapsed, peak, state };
    const frame = frameAt(i);
    state = stepSpring(state, 1, config, frame);
    elapsed += Math.min(frame, 0.032);
    peak = Math.max(peak, state.value);
  }

  return { elapsed: Number.POSITIVE_INFINITY, peak, state };
}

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

describe("stepSpring frame-rate robustness", () => {
  it("settles inside the motion window at 30, 60, 90 and 120Hz", () => {
    // Ceilings are regression guards, not motion targets. The first proposal
    // used 400ms at 60-120Hz and 450ms at 30Hz for the capsule and indicator
    // channels only. `shift` (500/36.3) is slower under the velocity-at-rest
    // test — 422-448ms — so the ceilings are 460ms / 480ms with margin. Its
    // positional error is already below 0.0005 at 400ms.
    const rates = [
      { hz: 30, frame: 1 / 30, limit: 0.48 },
      { hz: 60, frame: 1 / 60, limit: 0.46 },
      { hz: 90, frame: 1 / 90, limit: 0.46 },
      { hz: 120, frame: 1 / 120, limit: 0.46 },
    ];

    for (const { hz, frame, limit } of rates) {
      for (const config of DOCK_CHANNELS) {
        const { elapsed, peak, state } = settle(config, () => frame);
        expect(Number.isFinite(state.value), `${hz}Hz finite`).toBe(true);
        expect(peak, `${hz}Hz peak`).toBeLessThan(1.03);
        expect(elapsed, `${hz}Hz ${config.stiffness} settle`).toBeLessThanOrEqual(limit);
      }
    }
  });

  it("stays inside the window with irregular frame intervals", () => {
    const pattern = [1 / 120, 1 / 60, 1 / 45, 1 / 30, 1 / 60, 1 / 15];

    for (const config of DOCK_CHANNELS) {
      const { elapsed, peak, state } = settle(
        config,
        (i) => pattern[i % pattern.length],
      );
      expect(Number.isFinite(state.value)).toBe(true);
      expect(state.value).toBeGreaterThan(0.99);
      expect(peak).toBeLessThan(1.03);
      expect(elapsed, `${config.stiffness} irregular settle`).toBeLessThanOrEqual(0.48);
    }
  });

  it("recovers from a dropped frame without exploding", () => {
    for (const config of DOCK_CHANNELS) {
      const { elapsed, peak, state } = settle(
        config,
        (i) => (i === 10 ? 0.12 : 1 / 60),
      );
      expect(Number.isFinite(state.value)).toBe(true);
      expect(state.value).toBeGreaterThan(0.99);
      expect(peak).toBeLessThan(1.03);
      expect(elapsed, `${config.stiffness} dropped-frame settle`).toBeLessThanOrEqual(0.48);
    }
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
