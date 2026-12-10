import type { Metadata } from "next";
import { ShoppingBasket, WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

/** Fallback document served by the service worker when navigations fail offline. */
export default function OfflinePage() {
  return (
    <main className="velto-theme velto-public">
      <div className="velto-public-frame">
        <p className="velto-public-brand">
          <span className="velto-brand-icon"><ShoppingBasket size={18} strokeWidth={1.65} aria-hidden /></span> Grocery Tracker
        </p>
        <div className="velto-public-grid">
          <section className="velto-forest velto-public-hero">
            <WifiOff className="mb-2 size-8" strokeWidth={1.5} aria-hidden />
            <h1>You are offline</h1>
          </section>
          <div className="velto-public-paper">
            <p className="mb-5 text-sm leading-relaxed text-ink-muted">
              Reconnect to load live data and save changes. Purchases, balances and
              payments need a network connection, and nothing new is stored on
              this device while you are offline.
            </p>
            <form action="/" method="get">
              <button type="submit" className="velto-cta inline-flex min-h-11 w-full items-center justify-center px-4 text-sm font-bold">
                Reload app
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
