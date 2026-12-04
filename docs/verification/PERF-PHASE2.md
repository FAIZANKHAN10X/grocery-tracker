# Phase 2 — Loading and rendering architecture

Status: **implemented locally, awaiting approval. Not committed.**

Branch: `feat/nav-motion`
Phase 0 commit: `9207e39 perf: add phase 0 instrumentation and measurements`
Phase 1 commit: `67b1403 feat(auth): share server auth and remove client session gate`

Phase 2 changes are intentionally left uncommitted so they can be reviewed and
approved first.

## 1. Scope

Phase 2 replaces the single generic app-level skeleton with page-specific
loading compositions for all nine app routes:

- Home (`/`)
- Purchases (`/purchases`)
- Add Purchase (`/purchases/new`)
- Purchase Details (`/purchases/[purchaseId]`)
- Credit Ledger (`/ledger`)
- Payments (`/payments`)
- Stores (`/stores`)
- Reports (`/reports`)
- Settings (`/settings`)

Out of scope and untouched: authentication, allowlist, server authorisation,
database queries, migrations, client caching, navigation motion, visual
identity, dependencies.

## 2. Architecture decision

The existing `src/app/(app)/loading.tsx` rendered the same dashboard-shaped
skeleton (`SkeletonHero + SkeletonStats + SkeletonList + SkeletonCard`) for
every route. That is structurally wrong for list, form, detail and settings
screens, and it caused a visible re-layout when the real page arrived.

Phase 2 uses **one route-level boundary per route**, composed from shared
skeleton primitives:

- Each route owns a `loading.tsx` whose composition mirrors that route's real
  header, controls and content blocks.
- The home route was moved into `src/app/(app)/(home)/` so its
  `loading.tsx` applies only to `/`. The previous `(app)/loading.tsx` would
  otherwise remain a catch-all parent boundary for every child route.
- No additional `<Suspense>` boundaries were added inside pages. The server
  pages already await their data, so a route-level boundary is the single
  boundary that provides feedback during server render. Adding in-page
  Suspense around the same data would create nested boundaries and double
  flashes without streaming additional content.
- Client screens keep their existing in-page fallbacks via
  `AsyncContent.loadingFallback`. These are only used for client-initiated
  loads (for example `/purchases/[purchaseId]`, which has no server-seeded
  data) and are identical to the route skeletons, so the skeleton persists
  rather than flashing twice.

### Why route-level `loading.tsx`

- The app shell (`TopBar`, `BottomNav`) lives in `(app)/layout.tsx` above the
  loading boundary, so navigation stays mounted and uninterrupted.
- Prefetched navigations resolve from the RSC payload and do not wait on the
  boundary; fast content is never artificially delayed.
- Server authorisation still runs before any protected data is fetched. The
  skeleton contains no user data and is only reachable after the proxy/server
  gate allows the route.

## 3. Route-by-route loading architecture

| Route | Boundary | Skeleton composition | Server-seeded data |
| --- | --- | --- | --- |
| `/` | `src/app/(app)/(home)/loading.tsx` | Header, owing hero card, period segments, 2 stat cards, recent-trip list, shortcuts grid | Yes (`getDashboardData`) |
| `/purchases` | `src/app/(app)/purchases/loading.tsx` | Header, search, date segments, status segments, 4 trip rows, pagination | Yes (`getPurchasesPage`) |
| `/purchases/new` | `src/app/(app)/purchases/new/loading.tsx` | Header, trip-details card, item-entry card, payment card, submit button | No (client form) |
| `/purchases/[purchaseId]` | `src/app/(app)/purchases/[purchaseId]/loading.tsx` | Back/action row, header, summary grid, item rows, payment rows, primary action | No (client fetch) |
| `/ledger` | `src/app/(app)/ledger/loading.tsx` | Header, date segments, owing banner, 4 ledger rows | Yes (`getCreditLedger`) |
| `/payments` | `src/app/(app)/payments/loading.tsx` | Header, search, date segments, 4 payment rows, pagination | Yes (`getPaymentsPage`) |
| `/stores` | `src/app/(app)/stores/loading.tsx` | Header, search, 5 store rows | Yes (`getStores`) |
| `/reports` | `src/app/(app)/reports/loading.tsx` | Header, date segments, 4 stat cards, payment-mix card, ranked store rows | Yes (`getReportData`) |
| `/settings` | `src/app/(app)/settings/loading.tsx` | Header, account row, preferences group, integrations card, explore rows, support rows, sign-out row, footer | No (client settings) |

## 4. Reusable primitives

Added under `src/components/skeletons/`:

- `SkeletonPrimitives.tsx` — `SkeletonPage`, `SkeletonBlock`, `SkeletonCircle`,
  `SkeletonButton`, `SkeletonInput`, `SkeletonField`, `SkeletonSearch`,
  `SkeletonSegmented`, `SkeletonHeader`, `SkeletonSection`,
  `SkeletonSectionTitle`, `SkeletonCard`, `SkeletonListCard`,
  `SkeletonStatGrid`, `SkeletonPagination`, `PurchaseRowSkeleton`,
  `PaymentRowSkeleton`, `StoreRowSkeleton`, `TopStoreRowSkeleton`,
  `DetailItemRowSkeleton`, `SettingsRowSkeleton`.
- `PageSkeletons.tsx` — per-route compositions:
  `HomeSkeleton`, `HomeDataSkeleton`, `PurchasesSkeleton`,
  `PurchasesDataSkeleton`, `AddPurchaseSkeleton`, `PurchaseDetailSkeleton`,
  `PurchaseDetailDataSkeleton`, `LedgerSkeleton`, `LedgerDataSkeleton`,
  `PaymentsSkeleton`, `PaymentsDataSkeleton`, `StoresSkeleton`,
  `StoresDataSkeleton`, `ReportsSkeleton`, `ReportsDataSkeleton`,
  `SettingsSkeleton`.
- `index.ts` — public re-exports.

The primitives reuse the real design tokens and layout conventions:
`max-w-lg` + `px-3 py-3 sm:px-4 sm:py-4` (`Page`), `rounded-[var(--radius-xl)]`
+ `border-line` + `shadow-[var(--shadow-card)]` (`Card`), `h-11` +
`rounded-[var(--radius-sm)]` (`Input`), `h-9 rounded-full` (`Button`).
There are no gradients, no shimmer overlays and no colour changes.

## 5. State behaviour

### Initial load

- Server routes: the route skeleton shows until the server component and its
  data are ready, then the real screen replaces it in one pass.
- Client-fetch routes (`/purchases/new`, `/purchases/[purchaseId]`,
  `/settings`): the route skeleton hands over to the identical in-page
  skeleton, then to content.

### Background refresh

Unchanged. `AsyncContent` keeps the current data mounted and dims it with
`opacity-70` / `aria-busy`; it never replaces valid content with a full-page
skeleton. `useAsync` `keepPreviousData` semantics were not modified.

### Empty and error states

Unchanged. `AsyncContent` still renders `ErrorState` and `EmptyState` in the
same order and with the same copy. `FilteredEmpty` is unchanged.

### Fast responses

No delay is introduced. Prefetched routes skip the boundary entirely. The
skeleton is only rendered while the server or client request is actually
pending.

### Rapid navigation

The app shell stays mounted above every `loading.tsx`, so the dock indicator
and navigation motion are unaffected. Each route boundary is scoped to its own
segment; there are no nested loading boundaries inside a route.

### Reduced motion

Every skeleton block uses `motion-safe:animate-pulse`, so users with
`prefers-reduced-motion: reduce` get static placeholders. The existing reduced
motion rules for navigation are untouched.

### Accessibility

Skeletons are marked `aria-hidden` and contain no data. Real headers are used
where the title is known, so the loading composition reserves the correct
height without announcing placeholder content. Existing `role="status"` /
`aria-live` behaviour in `LoadingState` remains the fallback for any screen
that does not supply a skeleton.

## 6. Changed files

Added:

- `src/app/(app)/ledger/loading.tsx`
- `src/app/(app)/payments/loading.tsx`
- `src/app/(app)/purchases/loading.tsx`
- `src/app/(app)/purchases/new/loading.tsx`
- `src/app/(app)/purchases/[purchaseId]/loading.tsx`
- `src/app/(app)/reports/loading.tsx`
- `src/app/(app)/settings/loading.tsx`
- `src/app/(app)/stores/loading.tsx`
- `src/components/skeletons/SkeletonPrimitives.tsx`
- `src/components/skeletons/PageSkeletons.tsx`
- `src/components/skeletons/index.ts`
- `src/components/skeletons/skeletons.test.tsx`

Moved:

- `src/app/(app)/page.tsx` → `src/app/(app)/(home)/page.tsx`
- `src/app/(app)/loading.tsx` → `src/app/(app)/(home)/loading.tsx`
  (content replaced with `HomeSkeleton`)

Modified:

- `src/components/feedback/AsyncContent.tsx` — optional `loadingFallback`.
- `src/screens/DashboardPage.tsx` — uses `HomeDataSkeleton`.
- `src/screens/PurchasesPage.tsx` — `PurchasesDataSkeleton`.
- `src/screens/CreditLedgerPage.tsx` — `LedgerDataSkeleton`.
- `src/screens/PaymentsPage.tsx` — `PaymentsDataSkeleton`.
- `src/screens/StoresPage.tsx` — `StoresDataSkeleton`.
- `src/screens/ReportsPage.tsx` — `ReportsDataSkeleton`.
- `src/screens/PurchaseDetailPage.tsx` — `PurchaseDetailDataSkeleton`.
- `src/app/(app)/server.test.ts` — import path follows the `(home)` move.

No auth, service, action, query, middleware or navigation files were changed in
Phase 2.

## 7. Verification

### Static checks

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` (after clearing stale `.next` types) | Pass |
| `npm run lint` | Pass |
| `npm test` | 12 files, 169 tests pass |
| `npm run build` | Pass |

Build route table:

```text
┌ ƒ /
├ ○ /_not-found
├ ƒ /auth/callback
├ ƒ /auth/session
├ ƒ /auth/signout
├ ○ /blocked
├ ƒ /ledger
├ ○ /login
├ ○ /offline
├ ƒ /payments
├ ƒ /purchases
├ ƒ /purchases/[purchaseId]
├ ƒ /purchases/new
├ ƒ /reports
├ ƒ /settings
└ ƒ /stores
```

The `/` route still resolves at `/`; the `(home)` segment is a route group and
does not appear in the URL.

### Compiled loading modules

Each route's `loading.tsx` is present in the server build (verified by source
map and chunk inspection), including the home boundary in the `(home)` page
template chunk and the other eight route boundaries in their SSR chunks.

### Unauthenticated route matrix (local production server)

| Route | Result |
| --- | --- |
| `/` | `307 → /login` |
| `/purchases` | `307 → /login` |
| `/purchases/new` | `307 → /login` |
| `/purchases/abc` | `307 → /login` |
| `/ledger` | `307 → /login` |
| `/payments` | `307 → /login` |
| `/stores` | `307 → /login` |
| `/reports` | `307 → /login` |
| `/settings` | `307 → /login` |
| `/login` | `200` |

Protected skeletons are therefore not reachable before authorisation.

### Automated loading tests

`src/components/skeletons/skeletons.test.tsx` covers:

- all nine page skeletons render structural placeholders;
- all nine route `loading.tsx` modules render;
- `AsyncContent` prefers a page-specific fallback;
- the shared spinner remains when no fallback is supplied;
- error state preserved;
- empty state preserved;
- background refresh keeps valid content and sets `aria-busy`.

## 8. Limitations

- No authenticated browser session was available under the agreed constraints,
  so the following were not captured: screenshots, video, throttled-network
  traces, Lighthouse/CLS runs, and real slow-request behaviour in the browser.
- Skeleton fidelity is structural, not pixel-exact. Conditional sections
  (for example “Needs attention” or “Open credit”) are not always shown in the
  skeleton because their presence depends on data.
- Route-level `loading.tsx` is shown for the duration of the server render even
  on fast connections. No delay is added, but a very fast server can still
  produce a brief boundary render. Prefetched navigation avoids it.
- No database queries, auth calls or caching were changed, so Phase 1
  performance conclusions still stand and no new performance claim is made.
- The skeletons use the existing token palette; they do not attempt to match
  data-dependent tone colours (for example the owing hero card).

## 9. Mandatory pre-release checks

Authenticated browser verification remains outstanding and is mandatory before
release. It is recorded in `docs/verification/PRERELEASE-CHECKLIST.md` together
with the Phase 1 smoke tests.

## 10. Stop for approval

Phase 2 is implemented and verified statically, but it is **not committed**.
No push, merge or deployment has been performed. Review the route-by-route
architecture, skeleton fidelity and the limitation list before approving the
Phase 2 commit.
