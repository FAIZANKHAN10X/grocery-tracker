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
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md focus:outline-2 focus:outline-brand-600"
      >
        Skip to content
      </a>
      <OfflineBanner />
      <TopBar />
      {/*
        Padding uses CSS var --bottom-nav-clearance (index.css) so content
        always clears the floating pill — not dependent on Tailwind scanning.
      */}
      <main
        id="main-content"
        className="pb-[var(--bottom-nav-clearance)]"
        tabIndex={-1}
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
