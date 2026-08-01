import type { ReactNode } from "react";
import { BottomNav } from "@/components/layout/BottomNav";
import { TopBar } from "@/components/layout/TopBar";
import { OfflineBanner } from "@/components/pwa/OfflineBanner";

/** Shared app chrome: TopBar + main + BottomNav. */
export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-surface-muted">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md focus:outline-2 focus:outline-brand-600"
      >
        Skip to content
      </a>
      <OfflineBanner />
      <TopBar />
      <main
        id="main-content"
        className="pb-[calc(3.75rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))]"
        tabIndex={-1}
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
