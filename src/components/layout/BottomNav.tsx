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
 * Sticky footers should sit above the floating dock.
 * Matches --bottom-nav-clearance in index.css.
 */
export const BOTTOM_NAV_STICKY_OFFSET = "bottom-[var(--bottom-nav-clearance)]";

const items = [
  { href: "/", label: "Home", icon: Home, end: true },
  {
    href: "/purchases",
    label: "Purchases",
    shortLabel: "Buys",
    icon: ShoppingBag,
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
 * Floating squircle dock with a tonal pill highlight for the active tab.
 * Geometry (keep in sync with --bottom-nav-clearance in index.css):
 *   bottom-4 (1rem) + h-[68px] + pb-safe + air gap
 */
export function BottomNav() {
  const pathname = usePathname() ?? "/";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pb-safe sm:bottom-6">
      <nav
        aria-label="Primary"
        className={cn(
          "pointer-events-auto flex h-[68px] w-full max-w-[420px] items-center rounded-[var(--radius-xl)] border-0 bg-nav/45 px-2 backdrop-blur-[20px] backdrop-saturate-150",
          "shadow-[var(--shadow-nav)]",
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
                    "transition-all duration-200 ease-out active:scale-[0.92]",
                    isActive ? "bg-brand-50" : "active:bg-surface-sunken",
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
                      "max-w-full truncate text-[11px] tracking-wide transition-colors duration-200",
                      isActive
                        ? "font-bold text-brand-700"
                        : "font-medium text-ink-muted group-hover:text-ink",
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
