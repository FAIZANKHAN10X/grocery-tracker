"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Home,
  PlusCircle,
  Settings,
  ShoppingBag,
} from "lucide-react";
import { cn } from "@/utils/cn";

/**
 * Space taken by the floating pill above the viewport bottom:
 *   bottom-4 (1rem) / sm:bottom-6 (1.5rem)
 * + nav height 68px (4.25rem)
 * + pb-safe (home indicator)
 * + extra gap so the last buttons aren't flush under the pill (~1.5rem)
 *
 * Total ≈ 6.75rem (+ safe) mobile, ≈ 7.25rem (+ safe) sm+
 */
export const BOTTOM_NAV_CONTENT_PAD =
  "pb-[calc(7.25rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(8rem+env(safe-area-inset-bottom,0px))]";

/** Sticky footers / action rows should sit above the same clearance. */
export const BOTTOM_NAV_STICKY_OFFSET =
  "bottom-[calc(7.25rem+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(8rem+env(safe-area-inset-bottom,0px))]";

const items = [
  { href: "/", label: "Home", icon: Home, end: true },
  {
    href: "/purchases",
    label: "Purchases",
    shortLabel: "Buys",
    icon: ShoppingBag,
    // Exact match only so /purchases/new highlights Add, not Purchases
    end: true,
  },
  {
    href: "/purchases/new",
    label: "Add",
    icon: PlusCircle,
    end: true,
  },
  { href: "/ledger", label: "Ledger", icon: BookOpen, end: true },
  { href: "/settings", label: "More", icon: Settings, end: true },
] as const;

function isActivePath(pathname: string, href: string, end?: boolean): boolean {
  if (end || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Floating pill bottom navigation.
 * Routes: Home · Purchases · Add · Ledger · More
 */
export function BottomNav() {
  const pathname = usePathname() ?? "/";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pb-safe sm:bottom-6">
      <nav
        aria-label="Primary"
        className={cn(
          "pointer-events-auto flex h-[68px] w-full max-w-[420px] items-center rounded-[2rem] px-2",
          // Use design tokens (bg-background is not defined in this project)
          "border border-line bg-nav/95 shadow-[var(--shadow-float)] backdrop-blur-md",
        )}
      >
        <ul className="flex h-full w-full items-center justify-between">
          {items.map((item) => {
            const Icon = item.icon;
            const shortLabel =
              "shortLabel" in item ? item.shortLabel : item.label;
            const isActive = isActivePath(pathname, item.href, item.end);

            return (
              <li
                key={item.href}
                className="flex h-full flex-1 items-center justify-center"
              >
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full sm:w-16",
                    "transition-transform duration-200 ease-out active:scale-[0.92]",
                    "active:bg-surface-sunken",
                  )}
                >
                  <span
                    className={cn(
                      "flex items-center justify-center transition-colors duration-200",
                      isActive
                        ? "text-brand-700"
                        : "text-ink-subtle group-hover:text-ink-muted",
                    )}
                  >
                    <Icon
                      className="size-[22px] sm:size-6"
                      strokeWidth={isActive ? 2.5 : 1.75}
                      aria-hidden
                    />
                  </span>

                  <span
                    className={cn(
                      "max-w-full truncate text-[10px] tracking-wide transition-colors duration-200 sm:text-[11px]",
                      isActive
                        ? "font-bold text-brand-700"
                        : "font-medium text-ink-subtle group-hover:text-ink-muted",
                    )}
                  >
                    <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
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
