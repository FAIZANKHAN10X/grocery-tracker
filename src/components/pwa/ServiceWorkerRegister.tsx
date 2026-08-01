"use client";

import { useEffect } from "react";

/**
 * Registers the static-asset service worker in production only.
 * Dev stays unregistered to avoid stale HMR/cache confusion.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      } catch {
        // Silent: PWA is progressive enhancement
      }
    };

    void register();
  }, []);

  return null;
}
