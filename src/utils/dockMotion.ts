/**
 * Pure motion derivation for the elastic dock.
 *
 * Kept DOM-free so the geometry invariants can be unit tested:
 * - interaction scale never exceeds the resting size or falls below the floor
 * - material scale may overshoot upward but never below the floor
 * - adjacent hit boxes stay contiguous
 * - the indicator never collapses, inverts, or leaves the capsule
 */

export const NAV_HEIGHT = 68;
export const NAV_MIN_HEIGHT = 54;
export const MIN_HEIGHT_RATIO = NAV_MIN_HEIGHT / NAV_HEIGHT;

/** Material may overshoot the resting size by this fraction on release. */
export const MATERIAL_OVERSHOOT = 0.02;

/** Peak horizontal indicator stretch. Geometry may reduce it further. */
export const MAX_INDICATOR_STRETCH = 0.08;

/** How much of the lead/trail separation becomes visible stretch. */
export const INDICATOR_SPAN_GAIN = 0.35;

/** Keep the pill a hair inside the capsule's bounding box. */
export const INDICATOR_EDGE_INSET = 0.5;

/** Scroll accumulation thresholds (CSS px). */
export const SCROLL_UP = 18;
export const SCROLL_DOWN = 14;
/** Below this scroll offset the dock always stays expanded. */
export const TOP_ZONE = 48;
/** Stale accumulation (e.g. a slow drift) resets after this idle time. */
export const SCROLL_IDLE_MS = 140;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export interface ScaleFrame {
  /** Interaction width scale: clamped to [ratio, 1]. */
  sx: number;
  /** Interaction height scale: clamped to [minHeightRatio, 1]. */
  sy: number;
  /** Material width scale: may overshoot to 1 + MATERIAL_OVERSHOOT. */
  mx: number;
  /** Material height scale: may overshoot to 1 + MATERIAL_OVERSHOOT. */
  my: number;
  /** Per-cell inward offset, never positive, never past the contraction. */
  shift: number;
}

/**
 * Split the spring output into interaction and material scales.
 *
 * The interaction layer is what the finger can reach: it is bounded to
 * [ratio, 1] so hit boxes never grow past their resting size or shrink below
 * the 44px floor. The material layer is purely visual: it may overshoot the
 * resting size slightly on release, but never below the floor, so the capsule
 * can never become narrower than the touch targets it covers.
 */
export function deriveScaleFrame(
  widthProgress: number,
  heightProgress: number,
  ratio: number,
  shiftSpring: number,
): ScaleFrame {
  const safeRatio = clamp(finite(ratio, 1), 0, 1);
  const w = finite(widthProgress, 0);
  const h = finite(heightProgress, 0);

  const width = 1 - w * (1 - safeRatio);
  const height = 1 - h * (1 - MIN_HEIGHT_RATIO);

  const sx = clamp(width, safeRatio, 1);
  const sy = clamp(height, MIN_HEIGHT_RATIO, 1);
  const mx = clamp(width, safeRatio, 1 + MATERIAL_OVERSHOOT);
  const my = clamp(height, MIN_HEIGHT_RATIO, 1 + MATERIAL_OVERSHOOT);

  // Contiguity invariant: adjacent hit boxes share an edge, never overlap.
  // A shift more negative than (sx - 1) would pull cells over each other.
  const shift = Math.min(0, Math.max(finite(shiftSpring, 0), sx - 1));

  return { sx, sy, mx, my, shift };
}

export interface IndicatorFrameInput {
  /** Leading edge spring position, in slot units. */
  lead: number;
  /** Trailing edge spring position, in slot units. */
  trail: number;
  slotWidth: number;
  pillWidth: number;
  /** Material width scale; the pill grows with the capsule. */
  materialScaleX: number;
  navWidth: number;
  shift: number;
  mid: number;
  spanGain?: number;
  maxStretch?: number;
  edgeInset?: number;
}

export interface IndicatorFrame {
  /** Centre position in slot units, written to --dock-ind. */
  ind: number;
  /** Horizontal scale multiplier on top of the material scale. */
  stretch: number;
  /** Centre of the pill in nav pixels. */
  centerPx: number;
  /** Visible pill width in nav pixels. */
  widthPx: number;
  leftPx: number;
  rightPx: number;
  /** Scaled lead/trail separation in slot units, before the cap. */
  spanSlots: number;
}

/**
 * Turn the two edge springs into a centre and a horizontal stretch.
 *
 * The centre is the midpoint of the edges, so the pill's leading and trailing
 * edges follow the faster and slower springs respectively. The visible stretch
 * is a damped fraction of their separation, capped so the indicator can never
 * become a cartoonish ellipse. A final capsule-fit clamp guarantees the pill
 * stays inside the nav even at the narrowest viewport, where the resting pill
 * is almost as wide as its slot.
 */
export function deriveIndicatorFrame(
  input: IndicatorFrameInput,
): IndicatorFrame {
  const lead = finite(input.lead, 0);
  const trail = finite(input.trail, 0);
  const slotWidth = Math.max(finite(input.slotWidth, 1), 1e-4);
  const pillWidth = Math.max(finite(input.pillWidth, 1), 1e-4);
  const mx = Math.max(finite(input.materialScaleX, 1), 1e-4);
  const navWidth = Math.max(finite(input.navWidth, slotWidth), slotWidth);
  const shift = finite(input.shift, 0);
  const mid = finite(input.mid, 0);
  const spanGain = finite(input.spanGain ?? INDICATOR_SPAN_GAIN, 0);
  const maxStretch = Math.max(0, finite(input.maxStretch ?? MAX_INDICATOR_STRETCH, 0));
  const edgeInset = Math.max(0, finite(input.edgeInset ?? INDICATOR_EDGE_INSET, 0));

  const ind = (lead + trail) / 2;
  const spanSlots = Math.abs(lead - trail) * spanGain;

  const desired = 1 + (spanSlots * slotWidth) / (pillWidth * mx);
  const cap = 1 + maxStretch;
  let stretch = clamp(desired, 1, cap);

  const centerPx = slotWidth * (ind + (ind - mid) * shift + 0.5);
  const half = (pillWidth * mx * stretch) / 2;
  const maxHalf = Math.min(centerPx, navWidth - centerPx) - edgeInset;
  if (maxHalf > 0 && half > maxHalf) {
    stretch = Math.max(1, (2 * maxHalf) / (pillWidth * mx));
  }
  stretch = clamp(stretch, 1, cap);

  const widthPx = pillWidth * mx * stretch;
  return {
    ind,
    stretch,
    centerPx,
    widthPx,
    leftPx: centerPx - widthPx / 2,
    rightPx: centerPx + widthPx / 2,
    spanSlots,
  };
}

export interface IndicatorEntry {
  /** Slot the edges should target. */
  target: number;
  /**
   * True when the pill was hidden and must appear at the target instead of
   * travelling there.
   */
  snap: boolean;
}

/**
 * Resolve where the indicator edges go when the active tab changes.
 *
 * A negative active index means the route has no dock destination, so the pill
 * is hidden. There is no visible position to continue from: retargeting to
 * slot 0 would make the pill sweep in from the first tab when the user returns
 * to a dock route. Snap to the destination instead.
 */
export function resolveIndicatorEntry(
  previousActive: number,
  activeIndex: number,
): IndicatorEntry {
  const target = Math.max(0, finite(activeIndex, 0));
  const snap = previousActive < 0 && activeIndex >= 0;
  return { target, snap };
}

export interface ScrollDecisionInput {
  y: number;
  delta: number;
  now: number;
  lastAt: number;
  accumulated: number;
  minimised: boolean;
  scrollable: boolean;
}

export interface ScrollDecision {
  accumulated: number;
  lastAt: number;
  minimised: boolean;
  changed: boolean;
}

/**
 * Resolve one scroll frame into a minimised state.
 *
 * Accumulating small deltas keeps slow scrolling and 120Hz panels consistent
 * with a fast flick. A direction change clears the accumulator, and the
 * reverse threshold is deliberately larger than the entry threshold so a
 * small jitter cannot toggle the dock back and forth.
 */
export function resolveScroll(input: ScrollDecisionInput): ScrollDecision {
  const now = finite(input.now, 0);
  let accumulated = finite(input.accumulated, 0);
  const minimised = input.minimised;

  if (now - finite(input.lastAt, 0) > SCROLL_IDLE_MS) accumulated = 0;

  if (input.y <= 0) {
    return {
      accumulated: 0,
      lastAt: now,
      minimised: false,
      changed: minimised,
    };
  }

  if (input.delta === 0) {
    return { accumulated, lastAt: now, minimised, changed: false };
  }

  if (accumulated !== 0 && Math.sign(input.delta) !== Math.sign(accumulated)) {
    accumulated = 0;
  }
  accumulated += input.delta;

  if (
    !minimised &&
    accumulated >= SCROLL_DOWN &&
    input.y > TOP_ZONE &&
    input.scrollable
  ) {
    return { accumulated: 0, lastAt: now, minimised: true, changed: true };
  }
  if (minimised && accumulated <= -SCROLL_UP) {
    return { accumulated: 0, lastAt: now, minimised: false, changed: true };
  }

  return { accumulated, lastAt: now, minimised, changed: false };
}
