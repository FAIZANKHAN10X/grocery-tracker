"use client";

import { useOnlineStatus } from "@/hooks/useOnlineStatus";

/**
 * Non-intrusive banner when the device reports offline.
 * Does not block the UI; data screens still show last in-memory state if any.
 */
export function OfflineBanner() {
  const online = useOnlineStatus();

  if (online) return null;

  return (
    <div
      role="status"
      className="border-b border-warning/25 bg-warning-soft px-3 py-2 text-center text-xs font-medium text-warning sm:text-sm"
    >
      You are offline. New changes can’t be saved until you reconnect.
    </div>
  );
}
