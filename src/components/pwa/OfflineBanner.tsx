"use client";

import { useEffect, useState } from "react";

/**
 * Non-intrusive banner when the device reports offline.
 * Does not block the UI; data screens still show last in-memory state if any.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    function sync() {
      setOffline(!navigator.onLine);
    }
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="border-b border-warning/25 bg-warning-soft px-3 py-2 text-center text-xs font-medium text-warning sm:text-sm"
    >
      You are offline. Reconnect to continue syncing your grocery data.
    </div>
  );
}
