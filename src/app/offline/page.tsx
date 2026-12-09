import type { Metadata } from "next";
import { Page } from "@/components/ui";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

/**
 * Fallback document served by the service worker when navigations fail offline.
 */
export default function OfflinePage() {
  return (
    <Page className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <div className="mx-auto max-w-sm space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          Offline
        </p>
        <h1 className="text-xl font-semibold text-ink">You are offline</h1>
        <p className="text-sm text-ink-muted">
          Reconnect to load live data and save changes. Purchases, balances and
          payments need a network connection, and nothing new is stored on this
          device while you are offline.
        </p>
        <form action="/" method="get">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-brand-700 px-4 text-sm font-medium text-on-brand"
          >
            Reload app
          </button>
        </form>
      </div>
    </Page>
  );
}
