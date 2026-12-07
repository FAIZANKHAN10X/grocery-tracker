"use client";

import { useCallback, useEffect, useState } from "react";
import { readViewState, writeViewState } from "@/lib/session-cache";

/**
 * State that survives client navigation for the length of the session.
 * Used for filters and page numbers only — never for server financial data.
 * Values live in memory and are cleared with the data cache on sign-out.
 */
export function useSessionState<T>(
  key: string,
  initialValue: T,
): [T, (next: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState<T>(() =>
    typeof window === "undefined"
      ? initialValue
      : readViewState(key, initialValue),
  );

  useEffect(() => {
    writeViewState(key, value);
  }, [key, value]);

  const set = useCallback((next: T | ((previous: T) => T)) => {
    setValue(next);
  }, []);

  return [value, set];
}
