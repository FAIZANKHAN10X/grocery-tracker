/**
 * Deterministic, truncation-safe reads for Supabase/PostgREST.
 *
 * PostgREST caps any response at the server's `db-max-rows` setting (1000 by
 * default). Queries that mean "every matching row" must not rely on a single
 * response: the cap silently drops rows and makes financial totals wrong.
 *
 * `fetchAllPages` walks the full filtered set with `range()` and an exact
 * `count`. It advances by the number of rows actually returned, so a lower
 * server cap cannot skip rows either. Callers must request
 * `{ count: "exact" }` and provide a unique, stable order (normally ending in
 * `id`) so pages never overlap or miss rows.
 */

export const SUPABASE_PAGE_SIZE = 1000;

/** Hard stop for a runaway loop; 1,000 pages × 1,000 rows = 1M rows. */
const MAX_PAGES = 1_000;

export type PageResponse<T> = {
  data: T[] | null;
  error: { message: string } | null;
  count?: number | null;
};

export type AllPagesResult<T> = {
  data: T[];
  error: { message: string } | null;
  count: number | null;
};

export async function fetchAllPages<T>(
  build: (from: number, to: number) => PromiseLike<PageResponse<T>>,
  pageSize = SUPABASE_PAGE_SIZE,
): Promise<AllPagesResult<T>> {
  const all: T[] = [];
  let from = 0;
  let expected: number | null = null;
  let pages = 0;

  for (;;) {
    if (pages >= MAX_PAGES) {
      return {
        data: all,
        error: {
          message: "Query exceeded the safe pagination limit; refusing to return partial totals.",
        },
        count: expected,
      };
    }
    pages += 1;

    const to = from + Math.max(1, pageSize) - 1;
    const result = await build(from, to);
    if (result.error) {
      return { data: all, error: result.error, count: expected };
    }

    // The exact count is stable for the query and tells us whether a short
    // page means "done" or "the server cap is lower than the page size".
    if (expected === null && typeof result.count === "number") {
      expected = result.count;
    }

    const batch = result.data ?? [];
    all.push(...batch);

    if (batch.length === 0) break;
    if (expected !== null && all.length >= expected) break;

    // Advance by what we received, not by the requested size. If the server
    // caps at 100 rows, the next page starts at the first unseen row.
    from += batch.length;
  }

  return { data: all, error: null, count: expected };
}

/** Split an id list into request-sized chunks (avoids huge `in(...)` URLs). */
export function chunkIds(ids: string[], size = 100): string[][] {
  if (size <= 0) return ids.length ? [ids] : [];
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size));
  }
  return chunks;
}
