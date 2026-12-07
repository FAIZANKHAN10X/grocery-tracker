# Phase 3 — Query and database optimisation

Status: **correction pass implemented locally, awaiting approval. Not committed.**

Branch: `feat/nav-motion`
HEAD: `39a3251 feat: move search and aggregation to postgres`
Earlier commits preserved: `9207e39` (Phase 0), `67b1403` (Phase 1),
`38ee4e1` / `6c577a0` (Phase 2), `39a3251` (search/aggregation slice).

The earlier Phase 3 search/aggregation slice is already committed. The
pagination, response-cap and financial-consistency corrections described here
are intentionally left uncommitted for review. No SQL from
`supabase/proposals/phase3-optional.sql` has been applied.

## 1. Scope

Phase 3 reduces unnecessary database requests, transferred rows, payload width
and sequential chains on the read paths that run on every visit:

- Credit ledger
- Home dashboard
- Reports
- Purchase details
- Stores list and store details

It preserves every financial rule from Phases 0–2: monetary rounding,
outstanding balances, partial/credit/paid semantics, store totals, exact
displayed counts, ownership, allowlist and RLS.

Out of scope and untouched: applied migrations, service-role access, client
caching, optimistic updates, debounce, authentication, navigation motion,
visual design, dependencies, screenshots/video.

## 2. Before / after query architecture

Request counts are structural (derived from the code paths). Live query-plan
timings could not be measured because this environment has no applied-migration
or database access; see §9.

### Home `/`

| | Before | After |
| --- | --- | --- |
| Requests | 4 in parallel | 5 in parallel |
| Summary | `get_ledger_summary` RPC | same RPC |
| Range rows | every purchase in range, `purchase_items (*)` | newest `recentLimit` rows, `purchase_items (id, name)` |
| Open rows | every open purchase, `purchase_items (*)` | top 3 open rows, lite items + complete `(id, balance_remaining)` projection |
| Store count | head count | head count |
| Open total / count | reduced from every full open row in JS | reduced from the complete lightweight projection |

The one extra request is the lightweight balance projection; it replaces the
full open-row transfer and keeps the all-time total/count exact. Display rows
are bounded by what the screen renders.

### Reports `/reports`

| | Before | After |
| --- | --- | --- |
| Requests | 4 in parallel | 5 in parallel |
| Summary | `get_ledger_summary` RPC | same RPC |
| Range rows | every purchase in range, full item rows | `(store_id, total_amount, balance_remaining, stores(id,name))` only |
| Open rows | every open purchase, full item rows | top 5 open rows, lite items + complete balance projection |
| Store ranking | grouped in JS from full range rows | grouped in JS from the narrow spend projection |
| Store count | head count | head count |

Top-store grouping, ordering, rounding and purchase counts are unchanged; only
the transferred columns change.

### Credit ledger `/ledger`

| | Before | After |
| --- | --- | --- |
| Requests | 1 full open-row query (server-seeded; client reuses it) | 2 sequential statements per page: complete balance projection, then the page rows by id |
| Display rows | every open purchase, full item rows | one page (`LEDGER_PAGE_SIZE`, default 20, hard max 100) of lite item rows |
| Total owing | sum of displayed rows | sum of every matching open balance |
| Open count | displayed row count | every matching open trip |
| Bulk selection | displayed rows only | every matching open trip, or just the current page |
| Row access | every row rendered | every row reachable with Previous/Next; no permanent cap |

`getLedgerOpenData` no longer has a 200-row display cap. It returns:

- `items` — the requested page, ordered `balance_remaining desc, id asc`.
- `balances` — every matching `(id, balance_remaining)` from the same read,
  used for totals and dataset-wide selection.
- `totalOwing` / `openCount` — dataset-wide, never derived from `items`.
- `page` / `pageSize` / `hasMore` — clamped, deterministic pagination.

`buildLedgerOpenData` re-orders page rows to the balance ordering, overrides
the displayed balance with the snapshot balance, and drops any row that is no
longer in the open set. Pages are clamped, so a stale page number after
settlement returns the last valid page rather than an empty list.

The UI shows `x–y of N · Page a of b · pageSize/page` with Previous/Next. In
selection mode it distinguishes:

- **Select this page** — adds the visible page to the existing selection.
- **Select all N open** — selects every open trip in the dataset.
- **`C of N selected · M on this page`** — makes visible-page selection and
  dataset-wide selection explicit.

Selection is intersected with the latest balance snapshot on every render.
A trip paid in another tab disappears from the selection and its amount, so
the confirmation total cannot include a stale balance. The confirmation also
states how many selected trips are not on the current page, so hidden
selections are never implicit.

### Purchase details `/purchases/[purchaseId]`

| | Before | After |
| --- | --- | --- |
| Server seed | none | purchase + payments fetched after authorisation |
| Client first paint | purchase query, then payments query (sequential) | uses server seed; no client waterfall |
| Fallback path | sequential | purchase and payments in parallel |
| Payments | single response | paginated to the exact count |

Ownership and not-found behaviour are unchanged: both queries are RLS-scoped,
and a missing purchase still returns `null` rather than an error.

### Stores `/stores`

| | Before | After |
| --- | --- | --- |
| Store list + totals | list, then `get_store_totals` RPC (sequential) | both in parallel |
| Store list rows | single response | paginated to the exact count, `name asc, id asc` |
| Totals source | RPC, JS fallback retained | RPC guarded against the response cap, then paginated JS fallback |

### Store details `/stores/[storeId]`

| | Before | After |
| --- | --- | --- |
| Stage 1 | store row, then all-store totals RPC | store row + totals RPC in parallel with the store's purchases |
| Store purchases | single response | paginated to the exact count, deterministic order |
| Payments | single response | chunked by purchase id and paginated per chunk |
| Stage 2 | payments for those purchases | — |

Store header totals remain all-time; range-filtered purchase rows remain
range-filtered.

### Purchases and payments lists

Both screens render `x of N`, so the exact count is a product requirement, not
an optimisation target. `pageSize + 1` was considered and rejected because it
would remove the `N` the UI displays.

Non-search list reads are now truncation-safe: `getPurchases` and `getPayments`
walk every page with an exact count, and all paginated orderings end in a
unique `id` tie-breaker. The paged reads (`getPurchasesPage`,
`getPaymentsPage`) already used a single bounded range; they now also end in
`id asc`.

Search remains RPC → ids → fetch-by-ids. The RPC page loop collects every match
instead of assuming one 1000-row response. The `id` tie-breaker inside
`search_purchases` / `search_payments` still requires the corrective SQL in
§8.5; until it is applied, tied timestamps can theoretically overlap between
RPC pages. The client dedupes ids as a second line of defence.

## 3. Response-cap audit

PostgREST caps every response at `db-max-rows` (1000 by default). A query that
means “all matching rows” is wrong if it relies on one response. Every such
read was audited:

| Read | Claim | Risk before | Correction |
| --- | --- | --- | --- |
| `fetchOpenBalances` (Home/Reports/ledger) | every open balance | cap drops open trips, understating total/count | `fetchAllPages`, exact count, `balance_remaining desc, id asc` |
| `fetchPurchasesForRange` full fallback | every purchase in range | cap drops rows, understating summary/ranking | `fetchAllPages`, exact count, date/created/id order |
| `fetchPurchasesForRange({limit})` | newest N for display | bounded by design; N is 5/10 | unchanged; deterministic order |
| `fetchStoreSpendRows` | every purchase in range | cap drops stores/rows from ranking | `fetchAllPages`, exact count, `id asc` |
| `loadStoreTotals` RPC | one row per store | cap drops stores; missing stores get zero totals | trusts the result only when the exact `count` proves `rows.length >= count`; otherwise falls back to paginated purchases |
| `loadStoreTotals` fallback | every purchase | cap drops rows, understating totals | `fetchAllPages`, exact count, `id asc` |
| `getStores` | every matching store | cap drops stores | `fetchAllPages`, exact count, `name asc, id asc` |
| `getStoreById` | one store | single row | unchanged |
| `getStoreDetail` purchases | every purchase for the store | cap drops purchases/payments | `fetchAllPages`, exact count, date/created/id |
| `getStoreDetail` payments | every payment for those purchases | cap drops payments | id chunks + `fetchAllPages`, date/created/id |
| `getPurchases` non-search | every matching purchase | cap drops rows | `fetchAllPages`, exact count, unique tie-breaker |
| `getPurchases` search | every match | one RPC call capped at 1000 ids | loop RPC pages until `total`, dedupe ids, error if pages end early |
| `getPurchasesPage` | one page + exact count | page itself bounded | `id asc` added; exact count retained |
| `getPayments` non-search | every matching payment | cap drops rows | `fetchAllPages`, exact count, unique tie-breaker |
| `getPayments` search | every match | one RPC call capped at 1000 ids | loop RPC pages until `total`, dedupe ids, error if pages end early |
| `getPaymentsPage` | one page + exact count | page itself bounded | `id asc` added; exact count retained |
| `getPurchaseDetail` payments | every payment for one purchase | cap drops payments | `fetchAllPages`, exact count, date/created/id |
| `getLedgerSummary` RPC | one JSONB row | single row | unchanged |
| `getLedgerSummary` fallback | every purchase in range | cap drops rows | `fetchPurchasesForRange` paginated |
| `getDashboardData` open balances | every open balance | cap drops rows | `fetchOpenBalances` paginated |
| `getDashboardData` recent rows | newest N | bounded by design | unchanged |
| `getReportData` store spend | every in-range purchase | cap drops rows | `fetchStoreSpendRows` paginated |
| `storeCount` | exact count | head count, no rows | unchanged |
| `ensureStoreId` exact name match | one store by unique name | unique name; no aggregate | unchanged |
| `search_purchases` / `search_payments` ordering | stable page order | ties can overlap/skip across pages | proposed SQL adds `id asc` (§8.5) |

The shared helper is `src/services/supabase/paginate.ts`:

- `fetchAllPages(build, pageSize)` requests `{ count: "exact" }`, advances by
  the number of rows actually returned (not the requested page size), stops on
  an empty page or when the exact count is reached, and returns partial data
  together with the error.
- `chunkIds(ids, 100)` keeps `in(...)` URLs small; callers still page each
  chunk.

Callers must provide a stable, unique order, normally ending in `id`.

## 4. Financial correctness

| Invariant | How it is preserved |
| --- | --- |
| Money precision | `roundMoney` wraps every JS total; SQL sums are `numeric` cast to `numeric(12,2)`; no floating-point storage |
| Outstanding balance | `totalOwing` is summed from every matching open `balance_remaining`, never from the visible page |
| Partial payments | `balance_remaining` from the DB is used as-is; status derivation unchanged |
| Fully paid trips | excluded by `balance_remaining > 0` exactly as before |
| Credit trips | `amount_paid = 0` still maps to `credit` |
| Store totals | same `sum(total_amount)`, `sum(amount_paid)`, `sum(balance_remaining)`, `count(*)` semantics; paginated fallback uses the same columns |
| Purchase counts | summary RPC unchanged; top-store count still counts purchases |
| Date ranges | same `getDateRangeBounds` start/end values and inclusive `>=` / `<=` bounds |
| Ownership / RLS | every query still runs through the user-scoped client; no service-role access |
| Allowlist / auth | server pages still call `requireAllowedUser()` before any data read |
| Bulk settlement | still sends every selected id, not just the visible page |
| Stale selection | selection is intersected with the latest balance snapshot; paid ids drop out |
| Settlement total | confirmation is an estimate; `settle_purchases` re-reads authoritative balances with `FOR UPDATE`, skips missing/already-paid rows, and returns actual `cleared` / `skipped` / `total` |

### Snapshot consistency

The ledger read is two statements: the complete balance projection, then the
page rows by id. They are not one MVCC snapshot. A payment can commit between
them in a multi-writer scenario. Mitigations in the current code:

- Totals, open count and selection come from the balance projection, which is
  internally consistent.
- Page rows are re-ordered to the balance ordering; any row absent from the
  balance snapshot is omitted; the displayed balance is overridden with the
  snapshot balance.
- Settlement never trusts client totals. The RPC locks the selected purchase
  rows, re-reads `balance_remaining`, skips rows that are already paid or
  missing, and returns actual counts and total.
- The confirmation dialog says balances are re-checked and already-paid trips
  are skipped.

A single-snapshot RPC (`get_ledger_open_snapshot`) is proposed in
`supabase/proposals/phase3-optional.sql` §7 but is not required for
correctness and is not applied. Home/Reports similarly combine a summary RPC
with a balance projection; each aggregate is correct on its own, and no
financial write depends on the combined view.

## 5. Implementation

### New pure aggregation module

`src/services/supabase/ledger-aggregates.ts` holds the financial rules without
Supabase types:

- `resolveLedgerPage` — clamps page/page size and computes `from`/`to`.
- `buildSummary` — range totals, status counts, open total.
- `topStoresBySpend` — full-row fallback grouping.
- `topStoresFromSpendRows` — narrow-projection grouping with identical rules.
- `mapOpenBalances` / `sumOpenBalances` — rounding and all-open summation.
- `filterSelectedBalances` / `summarizeLedgerSelection` — dataset-wide and
  visible-page selection counts, total due and stale-id removal.

The SQL-backed and fallback paths share these helpers, so they cannot drift.

### Bounded ledger payload

`getLedgerOpenData` in `src/services/supabase/purchases.ts` returns the page
plus the complete balance set. `buildLedgerOpenData` is a pure assembly step,
tested without a database. `CreditLedgerPage` uses `balances` for totals,
selected amount and select-all, and `items` only for the visible page.

### Bounded dashboard/report reads

`getDashboardData` and `getReportData` run their independent reads in
parallel:

- summary RPC
- complete open-balance projection
- bounded open attention rows
- bounded recent rows / narrow store-spend projection
- store count

The summary RPC remains the source of range totals and status counts. If it is
unavailable, the fallback uses the same JS rules over a paginated lite range
fetch.

### Parallel detail reads

- `getPurchaseDetail` runs the purchase and payments reads together.
- `getStoreDetail` runs the store header/totals and the store's purchases
  together.
- `getStoreById` accepts a client and runs the store row with totals.

### Server seeding

- `/ledger` seeds `LedgerOpenData` for page 0.
- `/purchases/[purchaseId]` seeds `PurchaseDetail`.
- Home, reports, purchases, payments and stores were already server-seeded and
  keep their existing `initialData` contracts.

## 6. Tests

Added `src/services/supabase/phase3-query.test.ts`. Coverage:

- Ledger page payload returns the requested page while keeping all 250 balances
  for totals and selection.
- Every page is reachable; pages 0–2 cover all 250 ids exactly once.
- Out-of-range pages clamp to the last valid page.
- Empty ledger.
- A row absent from the balance snapshot is not displayed; the displayed
  balance comes from the snapshot.
- Money rounding across fractional balances.
- Cross-page selection: page 0 then page 1, selected counts, page counts,
  select-all total equals the full balance total.
- Representative ledger sizes **0, 200, 201, 999, 1000, 1001 and 2500**:
  every page is reachable, every id appears exactly once, total owing and open
  count stay exact.
- Concurrent balance change: a selected id that is no longer open is dropped
  and only the latest balances are totalled.
- Empty balance set is never “all selected”.
- `resolveLedgerPage` boundary cases (0, 2500, negative page, oversized page).
- `getLedgerOpenData` returns the requested page plus global totals, later
  pages, and clamps past the end.
- Balance-query and display-row failures surface as errors.
- `getPurchaseDetail` starts both reads together.
- `settlePurchases` reports the actual `cleared` / `skipped` / `total` from the
  RPC, rejects an empty selection without calling the RPC, and surfaces RPC
  failures.
- Search rejects a response that ends before the RPC-reported total instead of
  presenting a partial list as complete.
- Top stores from the narrow projection equal full-row grouping.
- Summary totals and status counts equal the previous JS rules.
- Date-range filtering preserves totals and store ranking.
- `fetchAllPages` returns every row for dataset sizes **0, 200, 201, 999,
  1000, 1001 and 2500** when the server caps each response at 100.
- `fetchAllPages` handles full 1000-row pages without duplicates or gaps
  (2500 rows, request offsets `0, 1000, 2000`).
- Partial data is returned together with a page error.
- Empty pages stop without a count.
- `chunkIds` preserves order and does not drop ids.

These are synthetic fixtures and a query double that honours `range()`,
`in("id", ...)` and `count`, so page/cap behaviour is exercised, not assumed.
They are mocked tests, not live database verification.

## 7. Regression results

Run on the correction working tree:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass, 0 warnings |
| `npm test` | 13 files / 212 tests pass |
| `npm run build` | pass (Next.js 16.4.6, 16 routes) |

Existing Phase 3 aggregation/search tests (`phase3.test.ts`) still pass.

## 8. Database proposals — not applied

`supabase/proposals/phase3-optional.sql` is a review artifact, not a
migration. Nothing in it has been applied. It contains:

### 8.1 `get_open_balance_summary()`

- Returns one row: `total_owing numeric(12,2)`, `open_count bigint`.
- `security invoker`, `user_id = auth.uid()`, `stable`.
- Replaces the `(id, balance_remaining)` projection on Home/Reports.
- Expected reduction: 1 row instead of N open rows on two screens.
- Rollback: `drop function if exists public.get_open_balance_summary();`.

### 8.2 `get_store_totals_for_store(uuid)`

- Returns `store_id uuid`, `total_spent numeric(12,2)`,
  `total_paid numeric(12,2)`, `total_credit numeric(12,2)`,
  `purchase_count bigint`.
- `security invoker`, explicit store id and `user_id = auth.uid()`.
- Expected reduction: aggregate one store instead of every store on store
  detail.
- Rollback: `drop function if exists public.get_store_totals_for_store(uuid);`.

### 8.3 `get_range_store_spend(date, date, int)`

- Returns `store_id uuid`, `store_name text`, `total_spent numeric(12,2)`,
  `total_credit numeric(12,2)`, `purchase_count bigint`.
- Ordered `total_spent desc, store_id asc`; limited to `p_limit` (default 5).
- `security invoker`, `user_id = auth.uid()`.
- Expected reduction: 5 rows instead of one row per purchase in range.
- Rollback: `drop function if exists public.get_range_store_spend(date, date, int);`.

### 8.4 `get_store_totals_page(int, int)`

- Returns the same totals as `get_store_totals()` plus `total_count bigint`,
  ordered by unique `store_id`.
- The client pages until it has collected `total_count` rows, so the PostgREST
  cap cannot silently zero a store.
- `security invoker`, `user_id = auth.uid()`.
- Expected reduction: avoids the full purchases scan currently used when the
  RPC response may be truncated.
- Rollback: `drop function if exists public.get_store_totals_page(int, int);`.

### 8.5 Corrective `search_purchases` / `search_payments`

- Same signatures and `jsonb` return shape as the committed migration
  `20260903000000_phase3_search_aggregation.sql`.
- Adds `id asc` to both the inner page ordering and the outer
  `array_agg(... order by ...)`.
- Needed because `purchase_date` / `payment_date` / `created_at` are not
  unique; offset pagination over a non-unique order can duplicate or skip rows.
- `security invoker`, `user_id = auth.uid()`.
- Rollback: re-apply the original definitions from the committed migration.

### 8.6 `purchase_search_view` / `payment_search_view`

- Both explicitly use `with (security_invoker = true)`.
- This is required: a function-level `security invoker` does **not** apply to a
  view. Without the reloption, the view runs with its owner's privileges and
  can bypass the invoker's RLS. PostgreSQL 15+ is required (Supabase supports
  it).
- Both also keep `where ... user_id = auth.uid()` as defence in depth.
- `revoke all ... from public, anon; grant select ... to authenticated`.
- Expected reduction: search from 2 sequential requests to 1 request.
- Rollback: drop each view.

### 8.7 Optional `get_ledger_open_snapshot(...)`

- Returns one `jsonb` object with `page`, `pageSize`, `openCount`,
  `totalOwing`, `hasMore`, `balances`, `items`.
- `balances` is the complete open set; `items` is the requested page with the
  same `purchase_items` / `stores` embeds as `PURCHASE_SELECT_LITE`.
- One statement gives the whole page a consistent snapshot and removes one
  round-trip. It is not required for correctness because settlement re-reads
  authoritative balances.
- `security invoker`, `user_id = auth.uid()`, page size clamped to 100.
- Rollback: `drop function if exists public.get_ledger_open_snapshot(int, int, uuid, date, date);`.

### 8.8 Index candidates

The index section is **commented out** and explicitly marked “not executable”.
There is no `explain (analyze, buffers)` evidence in this environment. Existing
single-column indexes may already be sufficient. No index is applied or
claimed as beneficial until a representative plan shows a scan/sort that the
index removes.

### Privileges and PUBLIC grants

PostgreSQL grants `EXECUTE` on new functions to `PUBLIC` by default, which
includes `anon` and `authenticated`. Every proposal therefore revokes from
`public, anon` before granting to `authenticated`. Views are similarly revoked
from `PUBLIC`/`anon` and granted `SELECT` only to `authenticated`. No
`security definer` and no service-role grants are used.

### Compatibility and rollback

All function proposals are additive or `create or replace` with the same
signature/return type. Views are additive. The search replacements are safe
after the committed migration. Rollback for each object is a `drop` (or
re-applying the original search definitions). None of this is applied.

## 9. Limitations

- No live database or applied-migration access, so no `explain (analyze)` or
  wall-clock query measurements. Request-count and payload comparisons are
  structural; test results and build/lint/typecheck are measured.
- No authenticated browser smoke test in this environment. SSR paint, token
  refresh, revoked/blocked recheck, sign-out, action denial, `/auth/session`,
  auth-call counts, live RLS isolation and the Phase 2 loading checks remain in
  `docs/verification/PRERELEASE-CHECKLIST.md`.
- Search is still two round-trips until the proposed view is approved.
- Home/Reports use one additional parallel request for the complete lightweight
  balance projection. This is a deliberate row-transfer trade-off; the
  proposed `get_open_balance_summary()` would remove it.
- Store detail still aggregates all stores for its header total until
  `get_store_totals_for_store()` is approved.
- The ledger reads balances and page rows in two statements, so they are not
  one MVCC snapshot. The balance snapshot is authoritative for totals and
  selection; settlement re-validates. The optional snapshot RPC would remove
  the window.
- Search RPC tie ordering remains non-deterministic until the §8.5 SQL is
  applied; the client dedupes ids but cannot recover a row skipped by the RPC.
- No new indexes were applied, so the query planner may still choose the
  existing single-column indexes.
- `get_store_totals()` is trusted only when its exact count proves the full
  result was returned; otherwise the code uses the paginated fallback. The
  proposed paginated RPC would remove the fallback.

## 10. Changed files

Modified:

- `docs/verification/PRERELEASE-CHECKLIST.md`
- `src/app/(app)/ledger/page.tsx`
- `src/app/(app)/purchases/[purchaseId]/page.tsx`
- `src/screens/CreditLedgerPage.tsx`
- `src/screens/PurchaseDetailPage.tsx`
- `src/services/index.ts`
- `src/services/supabase/index.ts`
- `src/services/supabase/ledger.ts`
- `src/services/supabase/payments.ts`
- `src/services/supabase/purchases.ts`
- `src/services/supabase/stores.ts`

Added:

- `src/services/supabase/ledger-aggregates.ts`
- `src/services/supabase/paginate.ts`
- `src/services/supabase/phase3-query.test.ts`
- `supabase/proposals/phase3-optional.sql`
- `docs/verification/PERF-PHASE3.md`

No migrations were added under `supabase/migrations/` and no SQL was applied.
