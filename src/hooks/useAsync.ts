import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ServiceResult } from "@/services";
import { createRequestGate } from "@/lib/request-gate";
import {
  DEFAULT_STALE_MS,
  cacheEpoch,
  dedupeRequest,
  readCacheEntry,
  subscribeCache,
  writeCache,
  type CacheRead,
} from "@/lib/session-cache";

export type AsyncStatus = "idle" | "loading" | "success" | "error";

export interface AsyncState<T> {
  status: AsyncStatus;
  data: T | null;
  error: string | null;
  isLoading: boolean;
  /** True while a request is in flight and previous data is still shown */
  isRefreshing: boolean;
  isEmpty: boolean;
  reload: () => void;
}

export interface UseAsyncOptions<T> {
  isEmpty?: (data: NonNullable<T>) => boolean;
  /**
   * Keep previous data visible while reloading (range changes, etc.).
   * Reduces layout thrash and unnecessary empty flashes.
   */
  keepPreviousData?: boolean;
  /**
   * Server-rendered first payload. When provided, the first client fetch is
   * skipped (the data is already on screen); `reload()` and dependency
   * changes still fetch normally.
   */
  initialData?: T | null;
  /**
   * Hold the first fetch until the client session is ready. Prevents a
   * client query from running before the browser Supabase client has loaded
   * its session from cookies.
   */
  enabled?: boolean;
  /**
   * Session-scoped cache key. The first visit fetches; a repeat visit within
   * `staleMs` reuses the value without a request, and an older value is shown
   * immediately while it refreshes in the background.
   */
  cacheKey?: string;
  /** Time a cached value is used without a background refresh. */
  staleMs?: number;
}

const MISS = { state: "miss" } as const;

/**
 * Load data from a service function with loading / error / empty states.
 * `loader` should return a ServiceResult; components stay storage-agnostic.
 */
export function useAsync<T>(
  loader: () => Promise<ServiceResult<T>>,
  deps: readonly unknown[],
  options: UseAsyncOptions<T> = {},
): AsyncState<T> {
  const {
    isEmpty: isEmptyFn,
    keepPreviousData = true,
    initialData,
    enabled = true,
    cacheKey,
    staleMs = DEFAULT_STALE_MS,
  } = options;
  const hasInitialData = initialData !== undefined && initialData !== null;

  // Read the cache once for the first render so a repeat visit paints the last
  // result immediately. The guard keeps server rendering and hydration
  // identical: module memory is only consulted in the browser.
  const [initialCache] = useState<CacheRead<T>>(() =>
    typeof window === "undefined" || !cacheKey
      ? MISS
      : readCacheEntry<T>(cacheKey, staleMs),
  );
  const seed =
    initialCache.state !== "miss"
      ? initialCache.data
      : hasInitialData
        ? initialData
        : null;
  const hasSeed = initialCache.state !== "miss" || hasInitialData;

  const [status, setStatus] = useState<AsyncStatus>(
    hasSeed ? "success" : "loading",
  );
  const [data, setData] = useState<T | null>(seed);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [gate] = useState(createRequestGate);
  const loaderRef = useRef(loader);
  const forceNext = useRef(false);
  // One-shot: effects re-run on dependency changes and StrictMode remounts,
  // so this must only suppress the very first load.
  const skipFirstFetch = useRef(
    hasInitialData && initialCache.state === "miss",
  );
  // The first effect may be held while the client session becomes ready.
  // If the caller's dependencies changed during that hold, the seeded data
  // no longer matches the requested filters and must be refetched.
  const initialDeps = useRef(deps);

  // Keep loader current without forcing effect re-runs when callers inline lambdas.
  useEffect(() => {
    loaderRef.current = loader;
  });

  const reload = useCallback(() => {
    forceNext.current = true;
    setTick((t) => t + 1);
  }, []);

  // A successful mutation clears affected keys; a mounted screen should
  // revalidate in the background instead of waiting for the next visit.
  useEffect(() => {
    if (!cacheKey) return;
    return subscribeCache((keys) => {
      if (keys === null || keys.includes(cacheKey)) {
        setTick((t) => t + 1);
      }
    });
  }, [cacheKey]);

  useEffect(() => {
    if (skipFirstFetch.current) {
      // Adopt the server payload into the cache once, so returning to this
      // screen is instant. Never overwrite a newer client-cached value.
      if (cacheKey && initialData !== undefined && initialData !== null) {
        const existing = readCacheEntry<T>(cacheKey, 0, Date.now());
        if (existing.state === "miss") writeCache(cacheKey, initialData);
      }
      if (!enabled) return;

      const depsChanged =
        deps.length !== initialDeps.current.length ||
        deps.some(
          (value, index) => !Object.is(value, initialDeps.current[index]),
        );

      skipFirstFetch.current = false;
      if (!depsChanged) return;
    }

    if (!enabled) return;

    const force = forceNext.current;
    forceNext.current = false;
    const cached = cacheKey
      ? readCacheEntry<T>(cacheKey, staleMs)
      : (MISS as CacheRead<T>);

    // Within the stale window the cached value is authoritative enough: show
    // it and skip the request. An explicit reload always bypasses this.
    if (!force && cached.state === "fresh") {
      setData(cached.data);
      setError(null);
      setStatus("success");
      return;
    }

    // Data-fetch lifecycle: mark loading when deps change (intentional).
    /* eslint-disable react-hooks/set-state-in-effect -- async load status machine */
    const id = gate.begin();
    if (cached.state !== "miss") {
      setData(cached.data);
    } else if (!keepPreviousData) {
      setData(null);
    }
    setStatus("loading");
    setError(null);
    /* eslint-enable react-hooks/set-state-in-effect */

    // Identical in-flight reads share one request. A fresh result is written
    // to the cache only when it succeeds and nothing invalidated the cache
    // while the request was running.
    const requestEpoch = cacheEpoch();
    const request = cacheKey
      ? dedupeRequest(cacheKey, () => loaderRef.current())
      : loaderRef.current();

    void request
      .then((result) => {
        if (!gate.isCurrent(id)) return;
        if (result.ok) {
          if (cacheKey && cacheEpoch() === requestEpoch) {
            writeCache(cacheKey, result.data);
          }
          setData(result.data);
          setStatus("success");
        } else {
          if (!keepPreviousData && cached.state === "miss") setData(null);
          setError(result.error);
          setStatus("error");
        }
      })
      .catch((cause: unknown) => {
        // Unexpected throws must not leave the UI stuck in loading forever.
        if (!gate.isCurrent(id)) return;
        if (!keepPreviousData && cached.state === "miss") setData(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "Something went wrong while loading.",
        );
        setStatus("error");
      });
    // deps are explicitly controlled by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional dependency list API
  }, [...deps, tick, keepPreviousData, enabled, cacheKey, staleMs]);

  const isEmpty = useMemo(() => {
    if (status !== "success") return false;
    if (data === null || data === undefined) return true;
    if (isEmptyFn) return isEmptyFn(data as NonNullable<T>);
    return Array.isArray(data) && data.length === 0;
  }, [status, data, isEmptyFn]);

  const isLoading = status === "loading" && data === null;
  const isRefreshing = status === "loading" && data !== null;

  return {
    status,
    data,
    error,
    isLoading,
    isRefreshing,
    isEmpty,
    reload,
  };
}
