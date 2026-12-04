"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Phase 0 client-side probe.
 *
 * Gated by `NEXT_PUBLIC_PERF_INSTRUMENTATION=1` at build time. Never enable
 * on the public production deployment.
 *
 * Records route commits, hydration, long tasks, RSC fetches and Supabase
 * request durations into `window.__GT_PERF__` for a lab harness. It never
 * records query strings, cookies, tokens or row data — only pathnames,
 * durations and transfer sizes.
 */

const ENABLED = process.env.NEXT_PUBLIC_PERF_INSTRUMENTATION === "1";
const MAX_ENTRIES = 1000;

type PerfEntry = {
  name: string;
  at: number;
  detail?: Record<string, string | number | boolean>;
};

declare global {
  interface Window {
    __GT_PERF__?: PerfEntry[];
  }
}

function push(entry: PerfEntry): void {
  const list = (window.__GT_PERF__ ??= []);
  list.push(entry);
  if (list.length > MAX_ENTRIES) {
    list.splice(0, list.length - MAX_ENTRIES);
  }
}

function pathOnly(href: string): string {
  try {
    return new URL(href, window.location.origin).pathname;
  } catch {
    return "";
  }
}

export function PerfProbe() {
  const pathname = usePathname();

  useEffect(() => {
    if (!ENABLED) return;

    // First client effect after hydration. Compared with navigationStart,
    // this is the lab's hydration proxy (not React's internal commit time).
    if (performance.getEntriesByName("gt:hydrated").length === 0) {
      performance.mark("gt:hydrated");
    }

    const nav = performance.getEntriesByType(
      "navigation",
    )[0] as PerformanceNavigationTiming | undefined;
    if (nav) {
      push({
        name: "navigation",
        at: Math.round(nav.startTime),
        detail: {
          ttfb: Math.round(nav.responseStart),
          dcl: Math.round(nav.domContentLoadedEventEnd),
          load: Math.round(nav.loadEventEnd),
          transferSize: nav.transferSize,
          type: nav.type,
        },
      });
    }

    const supported = PerformanceObserver.supportedEntryTypes ?? [];
    const observers: PerformanceObserver[] = [];

    if (supported.includes("longtask")) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          push({
            name: "longtask",
            at: Math.round(entry.startTime),
            detail: { duration: Math.round(entry.duration) },
          });
        }
      });
      observer.observe({ type: "longtask", buffered: true });
      observers.push(observer);
    }

    if (supported.includes("resource")) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as PerformanceResourceTiming[]) {
          const isRsc = entry.name.includes("_rsc=");
          const isSupabase = /supabase\.(co|in)/.test(entry.name);
          if (!isRsc && !isSupabase) continue;
          push({
            name: isRsc ? "rsc" : "supabase",
            at: Math.round(entry.startTime),
            detail: {
              duration: Math.round(entry.duration),
              transferSize: entry.transferSize,
              initiatorType: entry.initiatorType,
            },
          });
        }
      });
      observer.observe({ type: "resource", buffered: true });
      observers.push(observer);
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const path = pathOnly(anchor.href);
      if (!path) return;
      performance.mark("gt:nav-click");
      push({
        name: "nav-click",
        at: Math.round(performance.now()),
        detail: { path },
      });
    };
    document.addEventListener("click", onClick, true);

    return () => {
      document.removeEventListener("click", onClick, true);
      for (const observer of observers) observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!ENABLED) return;
    performance.mark("gt:route-commit");
    push({
      name: "route-commit",
      at: Math.round(performance.now()),
      detail: { path: pathname },
    });
  }, [pathname]);

  return null;
}
