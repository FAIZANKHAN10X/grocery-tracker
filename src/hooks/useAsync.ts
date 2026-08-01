import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ServiceResult } from "@/services";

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
}

/**
 * Load data from a service function with loading / error / empty states.
 * `loader` should return a ServiceResult; components stay storage-agnostic.
 */
export function useAsync<T>(
  loader: () => Promise<ServiceResult<T>>,
  deps: readonly unknown[],
  options: UseAsyncOptions<T> = {},
): AsyncState<T> {
  const { isEmpty: isEmptyFn, keepPreviousData = true } = options;
  const [status, setStatus] = useState<AsyncStatus>("loading");
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const requestId = useRef(0);
  const loaderRef = useRef(loader);

  // Keep loader current without forcing effect re-runs when callers inline lambdas.
  useEffect(() => {
    loaderRef.current = loader;
  });

  const reload = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const id = ++requestId.current;
    // Data-fetch lifecycle: mark loading when deps change (intentional).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async load status machine
    setStatus("loading");
    setError(null);
    if (!keepPreviousData) {
      setData(null);
    }

    void loaderRef
      .current()
      .then((result) => {
        if (id !== requestId.current) return;
        if (result.ok) {
          setData(result.data);
          setStatus("success");
        } else {
          if (!keepPreviousData) setData(null);
          setError(result.error);
          setStatus("error");
        }
      })
      .catch((cause: unknown) => {
        // Unexpected throws must not leave the UI stuck in loading forever.
        if (id !== requestId.current) return;
        if (!keepPreviousData) setData(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "Something went wrong while loading.",
        );
        setStatus("error");
      });
    // deps are explicitly controlled by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional dependency list API
  }, [...deps, tick, keepPreviousData]);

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
