"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type CSSProperties, type MouseEvent } from "react";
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
 * Motion model: the nav box never changes size. A material layer scales, each
 * tab translates inward and counter-scales its content, and one active pill
 * travels on its own spring. All of it is driven by --dock-* custom
 * properties written by useElasticNav; see that file for why.
 */
export function BottomNav() {
  const pathname = usePathname() ?? "/";
  const navRef = useRef<HTMLElement>(null);
  // -1 means the current route is not one of the dock destinations (for
  // example /reports or a purchase detail). The pill is hidden then, matching
  // the previous exact-match nav.
  const activeIndex = items.findIndex((item) =>
    isActivePath(pathname, item.href),
  );

  useElasticNav({ navRef, tabCount: TAB_COUNT, activeIndex, pathname });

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
          <div className="dock-indicator-pill h-14 w-14 rounded-full bg-brand-50 sm:w-16" />
        </div>

        <ul className="absolute inset-0 flex">
          {items.map((item, index) => {
            const Icon = item.icon;
            const shortLabel =
              "shortLabel" in item ? item.shortLabel : item.label;
            const isActive = index === activeIndex;

            return (
              <li key={item.href} className="relative min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(event) => onTabClick(event, isActive)}
                  className="dock-tab group pointer-events-auto absolute inset-0 flex items-center justify-center rounded-full"
                  style={{ "--i": index } as CSSProperties}
                >
                  <span className="dock-tab-inner relative flex flex-col items-center">
                    <span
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
                      aria-hidden
                      className={cn(
                        "dock-label absolute left-1/2 max-w-[84px] -translate-x-1/2 truncate text-[11px] tracking-wide transition-colors duration-200",
                        isActive
                          ? "font-bold text-brand-700"
                          : "font-medium text-ink-muted group-hover:text-ink",
                      )}
                    >
                      <span className="sm:hidden">{shortLabel}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
