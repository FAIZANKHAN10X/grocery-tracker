"use client";

import { useEffect, useState } from "react";

/**
 * Browser connectivity as React state.
 *
 * Starts optimistic (true) so server and first client render match; the
 * effect syncs the real value immediately. `navigator.onLine` is a hint, not
 * a guarantee — every real request still fails and reports on its own.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    function sync() {
      setOnline(navigator.onLine);
    }

    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  return online;
}
