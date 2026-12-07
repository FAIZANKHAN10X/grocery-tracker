"use client";

import { useEffect, useState } from "react";
import { debounce } from "@/utils/debounce";

/**
 * Debounce a rapidly changing value (search input) without binding the UI to
 * a specific request library. 275ms matches the Phase 4 search target.
 */
export function useDebouncedValue<T>(value: T, delayMs = 275): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const schedule = debounce((next: T) => setDebounced(next), delayMs);
    schedule(value);
    return () => schedule.cancel();
  }, [value, delayMs]);

  return debounced;
}
