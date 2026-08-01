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

const items = [
  { href: "/", label: "Home", icon: Home, end: true },
  {
    href: "/purchases",
    label: "Purchases",
    shortLabel: "Buys",
    icon: ShoppingBag,
  },
  {
    href: "/purchases/new",
    label: "Add",
    icon: PlusCircle,
    emphasize: true,
  },
  { href: "/ledger", label: "Ledger", icon: BookOpen },
  { href: "/settings", label: "More", icon: Settings },
] as const;

function isActivePath(pathname: string, href: string, end?: boolean): boolean {
  if (end || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname() ?? "/";

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 shadow-[var(--shadow-nav)] backdrop-blur-md pb-safe"
    >
      <ul className="mx-auto flex h-14 max-w-lg items-stretch justify-between px-0.5 sm:h-16 sm:px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const emphasize = "emphasize" in item && item.emphasize;
          const shortLabel =
            "shortLabel" in item ? item.shortLabel : item.label;
          const end = "end" in item ? item.end : false;
          const isActive = isActivePath(pathname, item.href, end);

          return (
            <li key={item.href} className="flex min-w-0 flex-1">
              <Link
                href={item.href}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium transition-colors sm:text-[11px]",
                  emphasize
                    ? isActive
                      ? "text-brand-700"
                      : "text-brand-600"
                    : isActive
                      ? "text-brand-700"
                      : "text-ink-subtle hover:text-ink-muted",
                )}
              >
                <span
                  className={cn(
                    "flex items-center justify-center rounded-full transition-colors",
                    emphasize &&
                      "mb-0.5 size-10 -mt-2 bg-brand-700 text-white shadow-md shadow-brand-700/25 sm:size-11 sm:-mt-3",
                    emphasize && isActive && "bg-brand-800",
                    !emphasize && "size-6 sm:size-7",
                  )}
                >
                  <Icon
                    className={cn(
                      emphasize ? "size-5 sm:size-6" : "size-5",
                    )}
                    strokeWidth={isActive || emphasize ? 2.25 : 1.75}
                    aria-hidden
                  />
                </span>
                <span
                  className={cn(
                    "max-w-full truncate",
                    emphasize && "text-brand-700",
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
  );
}
