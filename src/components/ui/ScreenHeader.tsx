"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/utils/cn";

// Stable no-op subscription for the hydration-safe client flag below.
const subscribe = () => () => {};

/**
 * Large screen title plus a compact frosted toolbar that appears once the
 * title scrolls past the top edge.
 *
 * The condensed state is a single class toggle driven by an
 * IntersectionObserver sentinel directly below the title — no scroll listener
 * and no rAF, so scrolling never re-renders the screen. The toolbar is fixed
 * (not sticky) so showing it cannot shift any content, and it is hidden from
 * assistive tech because the large title and the on-screen hero already carry
 * the same information.
 *
 * The toolbar intentionally has no interactive controls: actions live in the
 * content, which keeps the accessible name of the screen unambiguous.
 */
export function ScreenHeader({
  title,
  subtitle,
  signature,
  className,
}: {
  title: string;
  subtitle?: string;
  /** Live value echoed in the condensed toolbar (e.g. still owing). */
  signature?: {
    label: string;
    value: ReactNode;
  };
  className?: string;
}) {
  const expandRef = useRef<HTMLDivElement>(null);
  const condenseRef = useRef<HTMLDivElement>(null);
  const [condensed, setCondensed] = useState(false);
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    const expand = expandRef.current;
    const condense = condenseRef.current;
    if (!expand || !condense) return;

    /*
     * Two sentinels create a 24px dead zone, so the toolbar cannot flicker
     * when the page is parked on the threshold:
     *   - scrolling down condenses once the title bottom leaves the viewport;
     *   - scrolling up expands only after 24px of the title is visible again.
     */
    const expandObserver = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setCondensed(false);
    });
    const condenseObserver = new IntersectionObserver(([entry]) => {
      if (
        entry &&
        !entry.isIntersecting &&
        entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0)
      ) {
        setCondensed(true);
      }
    });

    expandObserver.observe(expand);
    condenseObserver.observe(condense);
    return () => {
      expandObserver.disconnect();
      condenseObserver.disconnect();
    };
  }, []);

  return (
    <>
      {isClient
        ? createPortal(
            <div
              aria-hidden="true"
              className={cn(
                "velto-theme velto-scroll-header gt-frosted fixed inset-x-0 top-0 z-30 pt-safe",
                "motion-safe:transition-opacity motion-safe:duration-[var(--duration-base)]",
                condensed ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              <div className="mx-auto flex h-12 w-full max-w-lg items-center gap-3 px-4 sm:px-5">
                <p className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-tight text-ink">
                  {title}
                </p>
                {signature ? (
                  <p className="flex shrink-0 items-baseline gap-1.5 text-[15px]">
                    <span className="text-[12px] font-medium text-ink-muted">
                      {signature.label}
                    </span>
                    <span className="font-semibold tabular-nums text-ink">
                      {signature.value}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}

      <header className={cn("velto-heading relative mb-4 sm:mb-5", className)}>
        <div className="pt-0.5 sm:pt-1">
          <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-ink sm:text-[2.25rem]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 max-w-[34ch] text-[15px] leading-snug text-ink-muted">
              {subtitle}
            </p>
          ) : null}
        </div>
        <div
          ref={expandRef}
          aria-hidden
          className="absolute inset-x-0 bottom-6 h-px"
        />
        <div
          ref={condenseRef}
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-px"
        />
      </header>
    </>
  );
}
