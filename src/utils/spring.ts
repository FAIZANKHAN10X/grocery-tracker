/**
 * Minimal spring integrator used by the bottom dock.
 *
 * Deliberately framework-free and DOM-free so it can be unit tested in the
 * node test environment. Values are unit-agnostic: the caller decides whether
 * a channel is a normalised 0..1 progress, a slot index or a ratio.
 *
 * Integration is semi-implicit Euler with a fixed substep. A fixed substep is
 * what keeps stiff springs stable on slow frames; the caller's frame delta is
 * never used directly as the integration step.
 */

export interface SpringConfig {
  /** Spring constant (higher = faster). */
  stiffness: number;
  /** Damping coefficient (lower = more overshoot). */
  damping: number;
  /** Defaults to 1. */
  mass?: number;
}

export interface SpringState {
  value: number;
  velocity: number;
}

export interface SettleThreshold {
  /** Absolute distance from target treated as arrived. */
  distance?: number;
  /** Absolute velocity treated as at rest (units per second). */
  velocity?: number;
}

/** 240 Hz substep — stable for stiffness values well above the ones used here. */
const MAX_SUBSTEP_SECONDS = 1 / 240;

/**
 * Largest frame delta that participates in integration. A longer delta (tab
 * backgrounded, main thread blocked) means we advance the clock by at most
 * this much and keep the existing velocity, rather than zeroing velocity or
 * integrating a huge step that would explode. Velocity is never clipped.
 */
const MAX_FRAME_SECONDS = 0.032;

export const DEFAULT_SETTLE: Required<SettleThreshold> = {
  distance: 0.0015,
  velocity: 0.01,
};

/**
 * Advance one spring frame.
 *
 * Retargeting is done by the caller (change `target`, keep `value` and
 * `velocity`), which is what gives interruption its continuity.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  config: SpringConfig,
  dtSeconds: number,
): SpringState {
  const mass = config.mass && config.mass > 0 ? config.mass : 1;
  const frame = Number.isFinite(dtSeconds)
    ? Math.min(Math.max(dtSeconds, 0), MAX_FRAME_SECONDS)
    : 0;

  let value = state.value;
  let velocity = state.velocity;

  // A non-finite state can only come from bad input; recover instead of
  // propagating NaN into CSS.
  if (!Number.isFinite(value) || !Number.isFinite(velocity)) {
    return { value: target, velocity: 0 };
  }

  let remaining = frame;
  while (remaining > 0) {
    const h = Math.min(remaining, MAX_SUBSTEP_SECONDS);
    const acceleration =
      (-config.stiffness * (value - target) - config.damping * velocity) / mass;
    velocity += acceleration * h;
    value += velocity * h;
    remaining -= h;
  }

  return { value, velocity };
}

/** True when the spring is close enough to rest that the loop can stop. */
export function isSettled(
  state: SpringState,
  target: number,
  threshold: SettleThreshold = DEFAULT_SETTLE,
): boolean {
  const distance = threshold.distance ?? DEFAULT_SETTLE.distance;
  const velocity = threshold.velocity ?? DEFAULT_SETTLE.velocity;
  return (
    Math.abs(state.value - target) <= distance &&
    Math.abs(state.velocity) <= velocity
  );
}

/**
 * Damping ratio of a config. 1 is critically damped, below 1 overshoots.
 * Exposed so the tuning constants can be asserted in tests and reviewed.
 */
export function dampingRatio(config: SpringConfig): number {
  const mass = config.mass && config.mass > 0 ? config.mass : 1;
  return config.damping / (2 * Math.sqrt(config.stiffness * mass));
}
