"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent,
} from "react";
import {
  BookOpen,
  Home,
  PlusCircle,
  Settings,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { useElasticNav } from "@/hooks/useElasticNav";

/**
 * Sticky footers should sit above the floating dock.
 * Matches --bottom-nav-clearance in index.css.
 */
export const BOTTOM_NAV_STICKY_OFFSET = "bottom-[var(--bottom-nav-clearance)]";

const items = [
  { href: "/", label: "Home", icon: Home },
  {
    href: "/purchases",
    label: "Purchases",
    shortLabel: "Buys",
    icon: ShoppingBag,
  },
  { href: "/purchases/new", label: "Add", icon: PlusCircle },
  { href: "/ledger", label: "Ledger", icon: BookOpen },
  { href: "/settings", label: "More", icon: Settings },
] as const;

const TAB_COUNT = items.length;
const MID = (TAB_COUNT - 1) / 2;

function isActivePath(pathname: string, href: string): boolean {
  return pathname === href;
}

/**
 * Floating squircle dock with an elastic, scroll-aware morph.
 *
 * Geometry contract (keep in sync with --bottom-nav-clearance in index.css):
 *   bottom-4 (1rem) + h-[68px] + pb-safe + air gap
 *
 * Four independent layers, so deformation never reaches the content:
 *   material    .dock-material        scales with the capsule
 *   selection   .dock-indicator(-pill) travels + deforms on its own spring
 *   content     .dock-visual/-stack   translate only; icons/labels keep size
 *   interaction .dock-hit             empty, tracks the visual slot, owns a11y
 *
 * Motion is driven by --dock-* custom properties written by useElasticNav;
 * see that file for why a rAF driver is used.
 */
export function BottomNav() {
  const pathname = usePathname() ?? "/";
  const navRef = useRef<HTMLElement>(null);
  // The pill's layout width is the base for the indicator stretch; it changes
  // between the mobile and sm breakpoints, so the driver measures it.
  const pillRef = useRef<HTMLDivElement>(null);
  // One representative stack is enough: every tab has identical geometry.
  const stackRef = useRef<HTMLSpanElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  // -1 means the current route is not one of the dock destinations (for
  // example /reports or a purchase detail). The pill is hidden then, matching
  // the previous exact-match nav.
  const activeIndex = items.findIndex((item) =>
    isActivePath(pathname, item.href),
  );

  useElasticNav({
    navRef,
    pillRef,
    tabCount: TAB_COUNT,
    activeIndex,
    pathname,
  });

  /*
   * Derive the minimise offset instead of hard-coding it.
   *
   * At rest the icon + gap + label block is centred as a unit. When the label
   * fades, the icon must land in the centre of the cell, so the whole block
   * drops by half of the label row (label line box + gap). That is exactly
   * (stack height - icon height) / 2, measured from the rendered content, so
   * it follows the real font metrics and the sm icon size automatically.
   */
  useEffect(() => {
    const nav = navRef.current;
    const stack = stackRef.current;
    const icon = iconRef.current;
    if (!nav || !stack || !icon) return;

    const measureRise = () => {
      const stackHeight = stack.getBoundingClientRect().height;
      const iconHeight = icon.getBoundingClientRect().height;
      if (stackHeight <= 0 || iconHeight <= 0) return;
      const rise = Math.max(0, (stackHeight - iconHeight) / 2);
      nav.style.setProperty("--dock-label-rise", `${rise.toFixed(2)}px`);
    };

    measureRise();
    const observer = new ResizeObserver(measureRise);
    observer.observe(stack);
    observer.observe(icon);
    // A late font swap changes the label line box, so re-measure once fonts
    // settle as well as on any layout resize.
    if (document.fonts) {
      void document.fonts.ready.then(measureRise).catch(() => undefined);
    }
    return () => observer.disconnect();
  }, []);

  const onTabClick = (
    event: MouseEvent<HTMLAnchorElement>,
    isActive: boolean,
  ) => {
    if (!isActive || window.scrollY <= 0) return;
    // Re-tapping the current tab is a scroll-to-top, not a navigation.
    event.preventDefault();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pb-safe sm:bottom-6">
      <nav
        ref={navRef}
        aria-label="Primary"
        className="dock pointer-events-none relative h-[68px] w-full max-w-[420px]"
        style={{ "--dock-mid": String(MID) } as CSSProperties}
      >
        <div
          aria-hidden
          className="dock-material absolute inset-0 rounded-[var(--radius-xl)] bg-nav shadow-[var(--shadow-nav)]"
        />

        <div
          aria-hidden
          className={cn(
            "dock-indicator absolute inset-y-0 left-0 flex items-center justify-center",
            activeIndex < 0 ? "opacity-0" : "opacity-100",
          )}
          style={
            {
              width: `calc(100% / ${TAB_COUNT})`,
              "--i-active": Math.max(0, activeIndex),
            } as CSSProperties
          }
        >
          <div
            ref={pillRef}
            className="dock-indicator-pill h-14 w-14 rounded-full bg-brand-50 sm:w-16"
          />
        </div>

        <ul className="absolute inset-0 flex">
          {items.map((item, index) => {
            const Icon = item.icon;
            const shortLabel =
              "shortLabel" in item ? item.shortLabel : item.label;
            const isActive = index === activeIndex;
            const isFirst = index === 0;

            return (
              <li
                key={item.href}
                className="dock-cell group relative min-w-0 flex-1"
              >
                {/*
                 * Interaction layer: an empty box that is translated and
                 * scaled with the visual slot. It carries the accessible name
                 * and click handling, so the content below can stay aria-hidden
                 * without duplicate announcements.
                 */}
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(event) => onTabClick(event, isActive)}
                  className="dock-hit pointer-events-auto absolute inset-0 rounded-full"
                  style={{ "--i": index } as CSSProperties}
                />

                {/*
                 * Content layer: translate only. It never inherits the
                 * material's scale, so icons keep their 22/24px size and the
                 * label keeps its 11px type at every point in the morph.
                 */}
                <span
                  aria-hidden
                  className="dock-visual pointer-events-none absolute inset-0 flex items-center justify-center"
                  style={{ "--i": index } as CSSProperties}
                >
                  <span
                    ref={isFirst ? stackRef : undefined}
                    className="dock-stack flex flex-col items-center gap-0.5"
                  >
                    <span
                      ref={isFirst ? iconRef : undefined}
                      className={cn(
                        "flex items-center justify-center transition-colors duration-200",
                        isActive
                          ? "text-brand-700"
                          : "text-ink-subtle group-hover:text-ink-muted",
                      )}
                    >
                      <Icon
                        className="dock-icon size-[22px] sm:size-6"
                        strokeWidth={isActive ? 2.5 : 1.75}
                        aria-hidden
                      />
                    </span>

                    <span
                      className={cn(
                        "dock-label max-w-[84px] truncate text-[11px] tracking-wide transition-colors duration-200",
                        isActive
                          ? "font-bold text-brand-700"
                          : "font-medium text-ink-muted group-hover:text-ink",
                      )}
                    >
                      <span className="sm:hidden">{shortLabel}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </span>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
