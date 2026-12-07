# Phase 4 — Client caching and interaction latency

Status: **implemented and committed locally** (`0d3e141` code, `608aeec`
verification). Awaiting approval to move past Phase 5.

Branch: `feat/nav-motion`
Base: `d53edee fix: paginate ledger and harden query limits`

No dependencies, migrations, SQL, RPC or schema changes were made. Nothing from
`supabase/proposals/phase3-optional.sql` was applied.

## 1. Scope

Phase 4 makes repeat tab navigation feel instant without weakening the
server-authoritative financial model:

- Reuse the last result for a screen while it is fresh.
- Paint a stale result immediately and refresh it in the background.
- Deduplicate identical in-flight reads.
- Debounce search and prevent an older response from replacing a newer one.
- Restore filters and page numbers for the session.
- Invalidate financial data after every successful mutation.
- Clear protected data on sign-out, session loss, allowlist denial and
  identity change.
- Keep the existing elastic bottom navigation unchanged.

Out of scope and untouched: Redis or other external caches, a state framework,
localStorage/IndexedDB persistence, optimistic monetary calculations,
authentication logic, navigation motion, visual design and database objects.

## 2. Caching architecture

Four layers, each solving a different delay:

| Layer | What it avoids | Lifetime |
| --- | --- | --- |
| Next Router Cache (`experimental.staleTimes`) | Re-running the server component and flashing a route skeleton | dynamic 30 s, static 300 s (client router) |
| Session data cache (`src/lib/session-cache.ts`) | Re-querying Supabase when returning to a screen | 15–60 s per group, memory only |
| In-flight dedupe | Two identical reads issued at the same time | until the request settles |
| View state (`useSessionState`) | Losing filters and page numbers on navigation | until session end |

`staleTimes.dynamic` defaults to 0 in the current Next.js version, so a
dynamic route is normally refetched on every client navigation. Setting it
to 30 s lets a recently rendered route be reused; server actions still call
`revalidatePath`, which invalidates those entries. Static routes keep the
default 300 s.

### Session data cache

`src/lib/session-cache.ts` stores `{ data, updatedAt }` in a module-level
`Map`. It also holds in-flight promises and view state. Nothing is written to
localStorage, IndexedDB, cookies or the service worker.

- Keys are deterministic: `group:filter:filter:page`, with each value
  URL-encoded. The group always gets a separator, so `invalidateCache(
  "stores:")` also matches an unfiltered stores key.
- Reads are browser-only (`typeof window === "undefined"` returns a miss), so
  server rendering and hydration cannot disagree.
- Only successful service results are written.
- An epoch counter is incremented by every invalidation. A request records
  the epoch before it starts and may only write its result if the epoch is
  unchanged; a response started before a mutation cannot repopulate the
  cache.
- Invalidation also drops matching in-flight promises, so a post-mutation
  read never joins a pre-mutation request.

Stale windows:

| Group | Window |
| --- | --- |
| Ledger | 15 s |
| Purchases, payments, purchase detail | 30 s |
| Dashboard, reports | 45 s |
| Stores | 60 s |

These are deliberately short. A financial screen may show a cached value only
while it is fresh (or while a stale value is being revalidated), and every
in-app mutation clears the relevant group immediately.

### `useAsync` integration

`src/hooks/useAsync.ts` gained two options, `cacheKey` and `staleMs`, without
changing its public result shape:

1. The first render reads the cache once (browser only) and seeds state from
   it, so a repeat visit paints content on the first frame.
2. A fresh entry skips the request entirely. A stale entry is shown while the
   request runs (`isRefreshing`).
3. `initialData` from the server is adopted into the cache when no client
   entry exists, so returning to a server-seeded screen is instant too.
4. A mounted screen subscribes to invalidations and revalidates its own key.
   `reload()` still forces a request.
5. The existing request-id gate is kept, so only the newest request may
   update state. The epoch guard protects the cache itself.
6. Identical concurrent reads share one promise through `dedupeRequest`.

Failed requests keep the previous data visible and surface the error; a failed
background refresh never replaces the cached value.

### Search and view state

- `useDebouncedValue` uses a trailing 275 ms debounce. Purchases, payments and
  stores query on the debounced value, so typing does not send one request per
  keystroke.
- `src/lib/request-gate.ts` guarantees that a slow earlier search cannot
  overwrite a newer result.
- `useSessionState` restores range, status, search text and page numbers after
  a tab switch. A page number is stored with the filter signature it belongs
  to, so changing filters requests page 0 in the same render (no throwaway
  request for the old page) and returning to the same filters restores their
  page.
- View state is memory-only and is cleared with the data cache when the
  session ends.

## 3. Invalidation map

| Successful action | Where it invalidates |
| --- | --- |
| Create purchase | `AddPurchasePage` |
| Edit purchase | `EditPurchaseSheet` |
| Delete purchase | `PurchaseDetailPage` |
| Record payment | `RecordPaymentSheet` |
| Delete payment | `PurchaseDetailPage` |
| Settle ledger selection | `CreditLedgerPage` |

`invalidateFinancialCaches()` drops every `dashboard:`, `reports:`,
`purchases:`, `purchase:`, `payments:`, `ledger:` and `stores:` entry. View
state is retained until the session ends, so filters survive a mutation.

## 4. Session and identity safety

Cached data belongs to one identity and is cleared at every boundary:

- `AuthProvider.signOut` and `clearLocalSession` clear the cache after the
  local session is confirmed gone.
- `AuthProvider` watches the user id. A different id (including sign-out from
  another tab through `onAuthStateChange`) clears the cache.
- `SessionBoundary` clears the cache when `/auth/session` reports
  unauthenticated or blocked, then performs a full navigation so the client
  Router Cache for protected routes is dropped as well.
- Settings and the blocked page now use `window.location.replace` after a
  successful sign-out for the same reason.
- A failed mutation or failed refresh never clears or overwrites the last
  known good value and is never presented as success.

Supabase remains authoritative: there are no optimistic monetary updates, no
client-side recalculation of balances, and the allowlist/RLS paths are
unchanged.

## 5. Verification

Run on the Phase 4 working tree:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass, 0 warnings |
| `npm test` | pass, 16 files / 233 tests |
| `npm run build` | pass, all 16 routes generated |

New focused tests:

- `src/lib/session-cache.test.ts` — key stability and encoding; fresh at the
  boundary and stale after it; group invalidation does not touch other
  groups; financial invalidation clears all financial groups but keeps
  unrelated keys; in-flight dedupe shares one request and retries later; a
  failed request is removed so the next attempt runs; invalidation supersedes
  an in-flight read; a failed refresh does not overwrite cached data; session
  cleanup clears data, view state and notifies listeners; view state survives
  until the session ends.
- `src/utils/debounce.test.ts` — only the last call in the window runs;
  cancellation prevents a late call; a later search starts a new window.
- `src/lib/request-gate.test.ts` — only the newest token is accepted; a slow
  old search cannot replace a newer result.

These are unit tests of the pure cache, debounce and gate logic. The existing
suite has no React testing library, so hook rendering is verified by
typecheck, lint and the production build rather than by mounting components.

### Not measured here

Live navigation timing, skeleton absence and network counts require an
authenticated browser and were not measured under the Phase 0–4 constraints.
The checklist in `PRERELEASE-CHECKLIST.md` §D covers those checks before
release. No percentage improvement is claimed.

## 6. Limitations

- The data cache lives in one tab and is lost on a full reload. That is
  intentional: it avoids persistence and cross-identity leakage.
- A change made in another tab or directly in the database is visible after
  the group's stale window (15–60 s) at the latest, and immediately after any
  in-app mutation in this tab.
- A stale entry is shown while its refresh runs. If the refresh fails, the old
  value remains with an error banner rather than disappearing.
- Auth revocation is detected by `SessionBoundary` on focus, visibility change
  or the 60 s interval, as before. Until detection, a route already in the
  Router Cache can be reused for up to 30 s; the detection path then clears
  both caches and performs a full navigation.
- No explicit prefetch props were added. The dock keeps Next's default
  `Link` behaviour, and the elastic navigation was not modified. Prefetching
  every protected dynamic route would issue authenticated work for screens
  the user may never open; the Router Cache window covers the common return
  path instead.
- Search debounce is client-side only; a direct deep link still queries once.

## 7. Changed files

New:

- `src/lib/session-cache.ts`, `src/lib/session-cache.test.ts`
- `src/lib/request-gate.ts`, `src/lib/request-gate.test.ts`
- `src/hooks/useDebouncedValue.ts`
- `src/hooks/useSessionState.ts`
- `src/utils/debounce.ts`, `src/utils/debounce.test.ts`
- `docs/verification/PERF-PHASE4.md`

Modified:

- `src/hooks/useAsync.ts` — cache/stale/dedupe/invalidation integration
- `src/contexts/AuthProvider.tsx` — identity and sign-out cleanup
- `src/components/auth/SessionBoundary.tsx` — session-loss cleanup and full
  navigation
- `src/components/purchases/EditPurchaseSheet.tsx`,
  `src/components/purchases/RecordPaymentSheet.tsx` — mutation invalidation
- `src/screens/DashboardPage.tsx`, `ReportsPage.tsx`, `PurchasesPage.tsx`,
  `PaymentsPage.tsx`, `CreditLedgerPage.tsx`, `StoresPage.tsx`,
  `PurchaseDetailPage.tsx`, `AddPurchasePage.tsx`, `SettingsPage.tsx` — cache
  keys, debounce, restored view state and invalidation
- `src/app/(public)/blocked/page.tsx` — full navigation after sign-out
- `next.config.ts` — `experimental.staleTimes`
- `docs/verification/PRERELEASE-CHECKLIST.md` — Phase 4 browser checks
- `docs/verification/PERF-PHASE3.md` — status corrected to the local commit

No new dependencies. No localStorage or IndexedDB. No SQL, migration, RPC or
schema change.
