"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import {
  DEFAULT_SETTLE,
  isSettled,
  stepSpring,
  type SettleThreshold,
  type SpringConfig,
} from "@/utils/spring";

/**
 * Elastic bottom dock driver.
 *
 * One requestAnimationFrame loop integrates a handful of springs and writes
 * the result to CSS custom properties on the nav element. React never
 * re-renders per frame; the only renders are the normal route-change ones.
 *
 * Why not CSS transitions or the Web Animations API:
 * - transitions cannot inherit velocity, so an interrupted tap or a scroll
 *   reversal restarts from zero and the motion snaps;
 * - WAAPI has no spring easing, and a `linear()` approximation still cannot be
 *   retargeted with the velocity it had at the interruption point.
 * A driver keeps `value` and `velocity` across retargets, which is exactly the
 * continuity the interaction needs.
 *
 * Everything the CSS needs is normalised, so nothing depends on absolute
 * pixels except the measured width ratio:
 *   --dock-sx/sy   current scale
 *   --dock-shift   per-cell inward offset, in cell widths
 *   --dock-label   1 = labels shown
 *   --dock-ind     active slot, in slot widths
 *   --dock-stretch velocity-derived pill stretch
 *   --dock-mid     (tabCount - 1) / 2, published for the CSS slot maths
 */

export const NAV_HEIGHT = 68;
export const NAV_MIN_HEIGHT = 54;

/** Minimum touch target; also the floor for the minimised capsule width. */
const MIN_HIT = 44;
/** Minimised capsule width as a fraction of the dock. */
const MIN_WIDTH_RATIO = 0.72;
const MIN_WIDTH_CEIL = 320;

/** Scroll accumulation thresholds (CSS px). */
const SCROLL_UP = 12;
const SCROLL_DOWN = 14;
/** Below this scroll offset the dock always stays expanded. */
const TOP_ZONE = 48;
/** Ignore the minimise gesture on pages that barely scroll. */
const MIN_SCROLLABLE = 120;
/** Stale accumulation (e.g. a slow drift) resets after this idle time. */
const SCROLL_IDLE_MS = 140;

type ChannelKey = "ratio" | "w" | "h" | "shift" | "label" | "ind";

interface Channel {
  value: number;
  velocity: number;
  target: number;
  config: SpringConfig;
  threshold: Required<SettleThreshold>;
}

/**
 * Tuning is intentionally on the subtle side: damping ratios land between
 * 0.78 and 1.0, so width leads height by a frame or two (the capsule
 * stretches), the indicator overshoots slightly, and labels never bounce.
 * These are starting values, not laws — visual review wins.
 */
const CONFIGS: Record<ChannelKey, SpringConfig> = {
  /** Measured minimised/expanded width ratio (no overshoot on resize). */
  ratio: { stiffness: 300, damping: 44 },
  /** Minimise progress for the width (0 expanded, 1 minimised). */
  w: { stiffness: 300, damping: 27 },
  /** Same progress for the height, stiffer so it trails the width. */
  h: { stiffness: 380, damping: 36 },
  /** Per-cell inward offset, in units of one cell width (0..-0.28). */
  shift: { stiffness: 320, damping: 29 },
  /** 0 = labels shown, 1 = labels hidden (no overshoot on text). */
  label: { stiffness: 420, damping: 41 },
  /** Active pill slot, spring-travelled on tab change. */
  ind: { stiffness: 420, damping: 35 },
};

const CHANNELS = Object.keys(CONFIGS) as ChannelKey[];

const IND_SETTLE: Required<SettleThreshold> = {
  distance: 0.0015,
  velocity: DEFAULT_SETTLE.velocity,
};

const RATIO_SETTLE: Required<SettleThreshold> = {
  distance: 0.0005,
  velocity: DEFAULT_SETTLE.velocity,
};

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

interface ElasticNavOptions {
  navRef: RefObject<HTMLElement | null>;
  tabCount: number;
  activeIndex: number;
  pathname: string;
}

export function useElasticNav({
  navRef,
  tabCount,
  activeIndex,
  pathname,
}: ElasticNavOptions): void {
  const channels = useRef<Record<ChannelKey, Channel>>({
    ratio: createChannel(CONFIGS.ratio, RATIO_SETTLE, MIN_WIDTH_RATIO),
    w: createChannel(CONFIGS.w, DEFAULT_SETTLE),
    h: createChannel(CONFIGS.h, DEFAULT_SETTLE),
    shift: createChannel(CONFIGS.shift, IND_SETTLE),
    label: createChannel(CONFIGS.label, DEFAULT_SETTLE),
    ind: createChannel(CONFIGS.ind, IND_SETTLE),
  });

  const raf = useRef(0);
  const lastFrame = useRef(0);
  const written = useRef<Record<string, string>>({});
  const reduced = useRef(false);
  const minimised = useRef(false);
  const activeRef = useRef(activeIndex);
  const tabCountRef = useRef(tabCount);
  const initialised = useRef(false);

  // Refs are synced after render, never during it.
  useEffect(() => {
    activeRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    tabCountRef.current = tabCount;
  }, [tabCount]);

  const apply = useCallback(() => {
    const el = navRef.current;
    if (!el) return;

    const { ratio, w, h, shift, label, ind } = channels.current;

    // The capsule must stay inside the measured range, even when the width
    // spring overshoots at either end: never past the expanded width (or the
    // cells would scale up while the shift is pinned at 0 and overlap) and
    // never below the 44px-per-tab floor. Clamping the written value leaves
    // the spring state untouched, so velocity is not clipped.
    const sx = Math.min(
      1,
      Math.max(1 - w.value * (1 - ratio.value), ratio.value),
    );
    const sy = 1 - h.value * (1 - NAV_MIN_HEIGHT / NAV_HEIGHT);
    const stretch = 1 + Math.min(Math.abs(ind.velocity) * 0.0075, 0.06);

    // Contiguity invariant: adjacent hit boxes share an edge, never overlap.
    // The shift spring can lead the width spring by a fraction of a pixel, so
    // clamp it to the exact contraction for the current sx. The spring keeps
    // running underneath; only the written value is bounded.
    const shiftValue = Math.min(0, Math.max(shift.value, sx - 1));

    write(el, written.current, "--dock-sx", sx);
    write(el, written.current, "--dock-sy", sy);
    write(el, written.current, "--dock-shift", shiftValue);
    write(el, written.current, "--dock-label", 1 - label.value);
    write(el, written.current, "--dock-ind", ind.value);
    write(el, written.current, "--dock-stretch", stretch);
  }, [navRef]);

  const stop = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
    lastFrame.current = 0;
  }, []);

  const tick = useCallback(
    function tick(now: number) {
      raf.current = 0;
      // A gap larger than a frame (blocked main thread, resumed tab) advances
      // the clock by one frame only. Velocity is preserved, never clipped.
      if (lastFrame.current === 0) lastFrame.current = now;
      const dt = Math.min((now - lastFrame.current) / 1000, 0.032);
      lastFrame.current = now;

      let moving = false;
      const ratio = channels.current.ratio;
      const advance = (channel: Channel) => {
        if (isSettled(channel, channel.target, channel.threshold)) {
          channel.value = channel.target;
          channel.velocity = 0;
          return;
        }
        const next = stepSpring(channel, channel.target, channel.config, dt);
        channel.value = next.value;
        channel.velocity = next.velocity;
        moving = true;
      };

      advance(ratio);
      // The cell contraction is derived every frame so a resize mid-morph
      // stays exact instead of using a stale target.
      channels.current.shift.target = minimised.current
        ? -(1 - ratio.value)
        : 0;

      for (const key of ["w", "h", "shift", "label", "ind"] as const) {
        advance(channels.current[key]);
      }

      apply();

      if (moving && !document.hidden) {
        raf.current = requestAnimationFrame(tick);
      } else {
        lastFrame.current = 0;
      }
    },
    [apply],
  );

  const start = useCallback(() => {
    if (raf.current || reduced.current || document.hidden) return;
    lastFrame.current = 0;
    raf.current = requestAnimationFrame(tick);
  }, [tick]);

  const setTarget = useCallback(
    (key: ChannelKey, target: number) => {
      const channel = channels.current[key];
      if (channel.target === target) return;
      channel.target = target;
      if (reduced.current) {
        channel.value = target;
        channel.velocity = 0;
        apply();
        return;
      }
      start();
    },
    [apply, start],
  );

  const setMinimised = useCallback(
    (next: boolean) => {
      const target = next && !reduced.current;
      if (minimised.current === target) return;
      minimised.current = target;
      setTarget("w", target ? 1 : 0);
      setTarget("h", target ? 1 : 0);
      setTarget("label", target ? 1 : 0);
      // The shift target is derived in the tick; nudge the loop so it starts
      // even when the progress springs are already at rest.
      if (reduced.current) {
        channels.current.shift.target = 0;
        apply();
      } else {
        start();
      }
    },
    [apply, start, setTarget],
  );

  /** Recompute geometry from the live width; springs keep their velocity. */
  const measure = useCallback(
    (initial: boolean) => {
      const el = navRef.current;
      if (!el) return;
      const width = el.clientWidth;
      if (width <= 0) return;

      const minWidth = Math.max(
        MIN_HIT * tabCountRef.current,
        Math.min(MIN_WIDTH_CEIL, width * MIN_WIDTH_RATIO),
      );
      // Never shrink below the 44px floor, even if that disables minimising.
      const ratio = Math.min(1, minWidth / width);

      if (initial) {
        written.current = {};
        const channel = channels.current.ratio;
        channel.value = ratio;
        channel.velocity = 0;
        channel.target = ratio;

        const shift = channels.current.shift;
        shift.value = minimised.current ? -(1 - ratio) : 0;
        shift.velocity = 0;
        shift.target = shift.value;

        const ind = channels.current.ind;
        const pillIndex = Math.max(0, activeRef.current);
        ind.value = pillIndex;
        ind.velocity = 0;
        ind.target = pillIndex;

        apply();
        return;
      }

      setTarget("ratio", ratio);
    },
    [apply, navRef, setTarget],
  );

  // Initial geometry + indicator snap happen before paint, so a deep link
  // never shows the pill sliding in from the first tab.
  useIsomorphicLayoutEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    measure(true);
  }, [measure]);

  // Reduced motion: snap, never spring, and never auto-minimise.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = media.matches;

    const onChange = () => {
      reduced.current = media.matches;
      if (!reduced.current) return;
      stop();
      minimised.current = false;
      for (const key of CHANNELS) {
        const channel = channels.current[key];
        if (key === "w" || key === "h" || key === "label" || key === "shift") {
          channel.target = 0;
        }
        channel.value = channel.target;
        channel.velocity = 0;
      }
      apply();
    };

    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [apply, stop]);

  // Route change: always come back expanded.
  useEffect(() => {
    setMinimised(false);
  }, [pathname, setMinimised]);

  // Active tab moved: travel, don't jump.
  useEffect(() => {
    setTarget("ind", Math.max(0, activeIndex));
  }, [activeIndex, setTarget]);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;

    let lastY = window.scrollY;
    let accumulated = 0;
    let lastAt = 0;
    let scrollRaf = 0;

    const scrollable = () =>
      document.documentElement.scrollHeight - window.innerHeight >
      MIN_SCROLLABLE;

    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        const y = window.scrollY;
        const now = performance.now();
        const delta = y - lastY;
        lastY = y;

        // Idle reset keeps a slow drift from accumulating into a gesture.
        if (now - lastAt > SCROLL_IDLE_MS) accumulated = 0;
        lastAt = now;

        // Safari's top overscroll reports negative offsets.
        if (y <= 0) {
          accumulated = 0;
          setMinimised(false);
          return;
        }
        if (delta === 0) return;

        // Accumulate small deltas so slow scrolling and 120Hz panels behave
        // the same as a fast flick on a 60Hz one.
        if (accumulated !== 0 && Math.sign(delta) !== Math.sign(accumulated)) {
          accumulated = 0;
        }
        accumulated += delta;

        // Positive delta = scrolling down (content moving up) = minimise.
        if (accumulated >= SCROLL_DOWN && y > TOP_ZONE && scrollable()) {
          accumulated = 0;
          setMinimised(true);
        } else if (accumulated <= -SCROLL_UP) {
          accumulated = 0;
          setMinimised(false);
        }
      });
    };

    // Keyboard focus is the only focus that should re-expand: a pointer focus
    // would move the targets under the finger mid-gesture.
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element && target.matches(":focus-visible")) {
        setMinimised(false);
      }
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onResize = () => measure(false);
    const onWindowBlur = () => {
      lastFrame.current = 0;
    };

    const observer = new ResizeObserver(() => measure(false));
    observer.observe(el);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("visibilitychange", onVisibility);
    el.addEventListener("focusin", onFocusIn);

    return () => {
      observer.disconnect();
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      el.removeEventListener("focusin", onFocusIn);
      stop();
    };
  }, [measure, navRef, setMinimised, start, stop]);
}

function createChannel(
  config: SpringConfig,
  threshold: Required<SettleThreshold>,
  initial = 0,
): Channel {
  return {
    value: initial,
    velocity: 0,
    target: initial,
    config,
    threshold,
  };
}

/** setProperty only when the value actually changed at printed precision. */
function write(
  el: HTMLElement,
  cache: Record<string, string>,
  name: string,
  value: number,
): void {
  const next = Number.isFinite(value) ? value.toFixed(4) : "0";
  if (cache[name] === next) return;
  cache[name] = next;
  el.style.setProperty(name, next);
}
