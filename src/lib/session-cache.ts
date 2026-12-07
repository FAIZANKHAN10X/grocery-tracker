/**
 * Session-scoped, in-memory cache for client screen data.
 *
 * Why this exists
 *   The App Router can keep a rendered route for a short time, but dynamic
 *   data pages still re-run their server component on navigation. A small
 *   module-level cache lets a repeat visit paint the last known result while
 *   a stale value refreshes in the background.
 *
 * Rules
 *   - Memory only. Nothing is written to localStorage, IndexedDB or cookies.
 *   - Cleared on sign-out, session loss, allowlist denial and identity change
 *     (see AuthProvider and SessionBoundary).
 *   - Financial reads are cached for a short time and every successful
 *     mutation clears all financial keys, so an edited balance is never
 *     presented as the authoritative value.
 *   - The cache never mutates a server value. It stores whatever the service
 *     returned and lets the next read replace it.
 */

export type CacheEntry<T> = {
  data: T;
  updatedAt: number;
};

export type CacheRead<T> =
  | { state: "miss" }
  | { state: "fresh"; data: T; ageMs: number }
  | { state: "stale"; data: T; ageMs: number };

/** Default time a cached screen is used without a background refresh. */
export const DEFAULT_STALE_MS = 30_000;

/** Short windows for data that a mutation can change directly. */
export const CACHE_STALE_MS = {
  ledger: 15_000,
  purchases: 30_000,
  payments: 30_000,
  purchaseDetail: 30_000,
  dashboard: 45_000,
  reports: 45_000,
  stores: 60_000,
} as const;

const FINANCIAL_PREFIXES = [
  "dashboard:",
  "reports:",
  "purchases:",
  "purchase:",
  "payments:",
  "ledger:",
  "stores:",
] as const;

const entries = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();
const viewState = new Map<string, unknown>();
const listeners = new Set<(keys: readonly string[] | null) => void>();
/**
 * Incremented on every invalidation. A request captures the value before it
 * starts and may only write its result back if nothing invalidated the cache
 * in the meantime — a pre-mutation response can never repopulate the cache.
 */
let epoch = 0;

export function cacheEpoch(): number {
  return epoch;
}

/**
 * Build a deterministic key. The group is always followed by a separator, so
 * `invalidateCache("stores:")` also matches a stores key with no filters.
 * Values are URL-encoded so a search containing `:` cannot collide with
 * another group or filter combination.
 */
export function cacheKey(
  group: string,
  ...parts: Array<string | number | boolean | null | undefined>
): string {
  const suffix = parts.map((part) =>
    part === null || part === undefined
      ? "-"
      : encodeURIComponent(String(part)),
  );
  return `${group}:${suffix.join(":")}`;
}

/** Read an entry with its freshness resolved against `staleMs`. */
export function readCacheEntry<T>(
  key: string,
  staleMs: number = DEFAULT_STALE_MS,
  now: number = Date.now(),
): CacheRead<T> {
  const entry = entries.get(key) as CacheEntry<T> | undefined;
  if (!entry) return { state: "miss" };

  const ageMs = Math.max(0, now - entry.updatedAt);
  return ageMs < staleMs
    ? { state: "fresh", data: entry.data, ageMs }
    : { state: "stale", data: entry.data, ageMs };
}

/** Store a successful service result. */
export function writeCache<T>(
  key: string,
  data: T,
  now: number = Date.now(),
): void {
  entries.set(key, { data, updatedAt: now });
}

/**
 * Deduplicate an in-flight load for one cache key. The promise is removed as
 * soon as it settles, so a later explicit reload starts a fresh request.
 */
export function dedupeRequest<T>(
  key: string,
  loader: () => Promise<T>,
): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const pending = loader().finally(() => {
    if (inflight.get(key) === pending) inflight.delete(key);
  });
  inflight.set(key, pending);
  return pending;
}

function removeWhere(predicate: (key: string) => boolean): string[] {
  // Any invalidation supersedes in-flight reads, even ones with no cache
  // entry yet (their first response is pre-mutation). Both cached and
  // in-flight keys are reported, so a mounted screen revalidates even when
  // its first load has not completed yet.
  epoch += 1;
  const touched = new Set<string>();

  for (const key of Array.from(inflight.keys())) {
    if (!predicate(key)) continue;
    inflight.delete(key);
    touched.add(key);
  }

  const removed: string[] = [];
  for (const key of entries.keys()) {
    if (!predicate(key)) continue;
    entries.delete(key);
    removed.push(key);
    touched.add(key);
  }

  if (touched.size > 0) {
    const keys = Array.from(touched);
    for (const listener of listeners) listener(keys);
  }
  return removed;
}

/** Drop every key in a group (for example `ledger:` or `purchases:`). */
export function invalidateCache(prefix: string): string[] {
  return removeWhere((key) => key.startsWith(prefix));
}

/** Drop every cached read that can contain financial values. */
export function invalidateFinancialCaches(): string[] {
  return removeWhere((key) =>
    FINANCIAL_PREFIXES.some((prefix) => key.startsWith(prefix)),
  );
}

/**
 * Clear all protected data. Called on sign-out, session loss, allowlist
 * denial and identity change. View state (filters, page numbers) is cleared
 * with it because it belongs to the ended session.
 */
export function clearSessionCache(): void {
  epoch += 1;
  entries.clear();
  inflight.clear();
  viewState.clear();
  for (const listener of listeners) listener(null);
}

/** Subscribe to invalidations. `null` means everything was cleared. */
export function subscribeCache(
  listener: (keys: readonly string[] | null) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Non-financial UI state kept for the length of the session. */
export function readViewState<T>(key: string, fallback: T): T {
  return viewState.has(key) ? (viewState.get(key) as T) : fallback;
}

export function writeViewState<T>(key: string, value: T): void {
  viewState.set(key, value);
}

/** Read-only helpers used by tests and diagnostics. */
export function cacheEntryCount(): number {
  return entries.size;
}

export function viewStateCount(): number {
  return viewState.size;
}
