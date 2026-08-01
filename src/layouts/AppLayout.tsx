import type { ReactNode } from "react";
import {
  BottomNav,
  BOTTOM_NAV_CONTENT_PAD,
} from "@/components/layout/BottomNav";
import { TopBar } from "@/components/layout/TopBar";
import { OfflineBanner } from "@/components/pwa/OfflineBanner";
import { cn } from "@/utils/cn";

/** Shared app chrome: TopBar + main + BottomNav. */
export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-surface-muted">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md focus:outline-2 focus:outline-brand-600"
      >
        Skip to content
      </a>
      <OfflineBanner />
      <TopBar />
      <main
        id="main-content"
        className={cn(BOTTOM_NAV_CONTENT_PAD)}
        tabIndex={-1}
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}

