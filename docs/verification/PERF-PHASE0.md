# Phase 0 — Performance Baseline & Bottleneck Breakdown

Captured: 2026-12-04  
Scope: Phase 0 only (instrumentation + baseline). No auth, database, query, caching, UI, skeleton or navigation changes.  
Status: **Complete. Unauthenticated, local production-build, bundle and authenticated production measurements captured.**

---

## 1. Executive summary

The app's server response is not the main suspect. The local production build answers static pages in **4–8 ms** and the deployed static `/login` in **~72 ms** (Vercel edge cache HIT). The measured network floor to Supabase is **~124 ms TTFB for Auth** and **~141 ms for REST**, with high tails.

Authenticated measurements on the deployed app (existing Chrome profile, `897×914` @2x, unthrottled) show the real cost is client-side and data-loading, not the static server:

- **Meaningful content takes ~2.0–2.5 s** on Home, Purchases, Ledger, Payments, Stores and Reports, while **Add Purchase and Settings (no server data) settle in ~0.52–0.57 s**.
- **LCP is misleadingly early** (220–936 ms) because it captures the shell/header; the data skeleton replaces it and meaningful content arrives ~1.6–2.1 s after TTFB.
- **Repeated SPA tab switches** show first feedback in ~31 ms, but data routes keep a skeleton for **~1.4 s median** (p95 ~1.7 s) before content.
- **Post-load client work** adds **~310–360 ms even on static shells** (Add Purchase/Settings) and **~220–500 ms on data routes** after the `load` event. This is the measured footprint of the client `RequireAuth`/hydration gate.
- The two `auth.getUser()` validations (proxy + page) are still source-confirmed; the deployed build has no internal instrumentation, so their exact split is not measured. TTFB is **~0.13–0.17 s** for static shells vs **~0.35–0.81 s** for data routes, consistent with extra server auth/data work.

Measured facts, source-confirmed defects and unmeasured hypotheses are separated below.

---

## 2. Environment and version verification

| Item | Value |
|---|---|
| Machine | Local macOS development machine, `darwin x64` |
| Node / npm | `v24.16.0` / `11.13.0` |
| Framework | Next.js `16.2.12`, React `19.2.7`, Tailwind `4.3.2` |
| Supabase | `@supabase/ssr 0.12.4`, `supabase-js 2.110.3` |
| Local branch | `feat/nav-motion`, HEAD `8542d23`, 6 commits ahead of `origin/feat/nav-motion` |
| Deployed URL | `https://grocery-tracker-eta.vercel.app` |
| Deployed manifest version | `3.1.0` |
| Deployed service worker | `CACHE_VERSION = "gt-v3.1.0"` |
| Local package version | `3.1.0` |
| Supabase project | Same project as local `.env.local` (verified from public client bundle) |
| Authenticated browser | Google Chrome `158.0.8127.108`, existing user profile |
| Authenticated viewport | `897×914` CSS px, DPR `2` |
| Authenticated network | Unthrottled real network (user machine) |
| Authenticated method | Read-only AppleScript JS in the existing Grocery Tracker tab; no cookies/tokens/storage accessed |

### Version parity

The version string matches (`3.1.0`), and the deployed app uses the same Supabase project as local. However, **version string parity is not commit parity**: local HEAD is 6 commits ahead on `feat/nav-motion` (elastic bottom navigation), so the deployed build is not commit-identical to local HEAD. Authenticated access is now confirmed (page title `Home · Grocery Tracker`), but nav-motion parity was not re-verified in this run.

The deployed `/login` response is `x-vercel-cache: HIT`; it is a prerendered, data-free page. Authenticated routes are dynamic (`ƒ`) and are not edge-cached.

---

## 3. What was measured

### 3.1 HTTP baseline — local production build

Command: `PERF_INSTRUMENTATION=1 NEXT_PUBLIC_PERF_INSTRUMENTATION=1 npm run build` then `npm start -- -p 3100`, 9 requests per route (1 cold + 8 warm), localhost, no network throttling.

| Route | Status | First TTFB | Warm median | Warm p95 | Bytes |
|---|---:|---:|---:|---:|---:|
| `/login` | 200 | 60.8 ms | **6.8 ms** | 7.9 ms | 9,831 |
| `/offline` | 200 | 12.2 ms | **4.0 ms** | 4.4 ms | 11,001 |
| `/` | 307 → `/login` | 3.3 ms | 2.7 ms | 3.9 ms | 6 |
| `/purchases` | 307 → `/login` | 7.1 ms | 2.0 ms | 2.5 ms | 6 |
| `/ledger` | 307 → `/login` | 2.3 ms | 1.9 ms | 2.1 ms | 6 |
| `/payments` | 307 → `/login` | 2.2 ms | 1.7 ms | 1.8 ms | 6 |
| `/stores` | 307 → `/login` | 1.9 ms | 1.8 ms | 2.3 ms | 6 |
| `/reports` | 307 → `/login` | 2.2 ms | 2.0 ms | 2.2 ms | 6 |
| `/purchases/new` | 307 → `/login` | 1.9 ms | 1.9 ms | 2.3 ms | 6 |
| `/settings` | 307 → `/login` | 1.7 ms | 1.9 ms | 2.8 ms | 6 |

The 307 rows are unauthenticated middleware redirects. `getUser()` returns locally with no session cookie, so **these numbers do not include an Auth network call** and must not be read as authenticated middleware cost.

### 3.2 HTTP baseline — deployed production (unauthenticated)

Same 9-sample method, against the live Vercel deployment.

| Route | Status | First TTFB | Warm median | Warm p95 | Bytes |
|---|---:|---:|---:|---:|---:|
| `/login` | 200 | 229.1 ms | **72.3 ms** | 103.1 ms | 10,093 |
| `/offline` | 200 | 74.9 ms | **65.7 ms** | 83.3 ms | 11,253 |
| `/` | 307 → `/login` | 60.4 ms | 71.9 ms | 174.2 ms | 15 |
| `/purchases` | 307 → `/login` | 58.2 ms | 70.9 ms | 141.9 ms | 15 |
| `/ledger` | 307 → `/login` | 76.2 ms | 71.4 ms | 81.3 ms | 15 |
| `/payments` | 307 → `/login` | 96.9 ms | 62.4 ms | 74.7 ms | 15 |
| `/stores` | 307 → `/login` | 235.6 ms | 66.1 ms | 158.9 ms | 15 |
| `/reports` | 307 → `/login` | 61.9 ms | 68.1 ms | 88.2 ms | 15 |
| `/purchases/new` | 307 → `/login` | 64.1 ms | 56.5 ms | 72.9 ms | 15 |
| `/settings` | 307 → `/login` | 124.8 ms | 64.8 ms | 128.8 ms | 15 |

Again, the 307 rows are unauthenticated. `/login` and `/offline` are prerendered/cached and do not represent dynamic authenticated pages.

### 3.3 Supabase network floor

15 `curl` samples per endpoint from the test machine, new connection per sample:

| Endpoint | DNS | TCP | TLS | TTFB median | TTFB p95 |
|---|---:|---:|---:|---:|---:|
| `/auth/v1/health` | 3.9 ms | 21.3 ms | 53.5 ms | **124.2 ms** | 398.5 ms |
| `/rest/v1/stores?select=id&limit=1` | 3.9 ms | 27.3 ms | 54.0 ms | **140.5 ms** | 1,177.9 ms |

A separate Node `fetch` probe (9 samples, connection reuse differs) measured Auth median **95.7 ms** (p95 1,388 ms) and REST median **298.1 ms** (p95 551.3 ms). The spread shows high tail variance; the order of magnitude is consistent: **each Supabase round trip costs roughly 100–150 ms median here, with occasional 0.4–1.2 s tails**.

Implication: a page that performs middleware auth → page auth → data query sequentially pays roughly **250–400 ms of network floor** before rendering, on a good sample. On a cold serverless connection or a worse mobile network, more.

### 3.4 Bundle

| Metric | Value |
|---|---|
| `.next/static` total | **1.2 MB** |
| JS files / raw / gzip | 30 files, **1,076 KB raw**, **327 KB gzip** |
| Largest chunk | 258 KB raw / **68 KB gzip** (Supabase JS) |
| Second chunk | 224 KB raw / **70 KB gzip** (React DOM) |
| Next largest | 129 KB raw / 35 KB gzip; 110 KB raw / 39 KB gzip; 56 KB raw / 17 KB gzip |
| CSS | 50 KB raw / **10 KB gzip** |

The prior v3.0.0 baseline reported 1.2 MB total and 248/224 KB largest chunks. Total size has not regressed, but the JS payload is still heavy for a mobile-first PWA. JS transfer and execution on a throttled phone were not measured with auth.

### 3.5 Build route classification

```
ƒ /                       ƒ /ledger               ƒ /payments
ƒ /purchases              ƒ /reports              ƒ /stores
ƒ /purchases/[purchaseId] ƒ /auth/callback
○ /login                  ○ /offline              ○ /blocked
○ /settings               ○ /purchases/new        ○ /_not-found
```

The four list screens are now dynamic server-rendered routes (Phase 6b). `/settings` and `/purchases/new` are static shells with no server data, still protected by middleware.

---

## 4. Authenticated measurement — completed

### 4.1 Method and environment

The authenticated run reused the existing signed-in Chrome profile and the already-open Grocery Tracker tab. No new profile, OAuth sign-in, cookie export or token access was used. Chrome 158 blocks CDP remote debugging on the default profile, so measurement used read-only JavaScript via AppleScript after enabling `View → Developer → Allow JavaScript from Apple Events`. Only the Grocery Tracker tab was addressed; no screenshots or video were captured; the session was not signed out.

- Browser: Google Chrome `158.0.8127.108`
- Viewport: `897×914` CSS px, DPR `2` (desktop window)
- Network: unthrottled real network
- Session verified: page title `Home · Grocery Tracker`
- PWA controller: `true`
- Sample counts: 3 cold + 3 warm full loads per priority route (Home, Purchases, Ledger, Add Purchase, Settings); 1 + 1 for Payments, Stores, Reports; 4 rounds of 5 SPA tab switches (20 transitions)

"Cold" means a full document navigation to a unique URL to bypass the document cache; subresources may still be cached. "Warm full" means a full document navigation to the plain URL. SPA transitions are client-side tab switches with no full reload.

### 4.2 Full-document loads (warm medians, ms)

| Route | TTFB | DCL | Load | FCP | LCP | Meaningful content | Skeleton | Resources | RSC | Supabase |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | 388.0 | 1,824.5 | 1,841.5 | 500 | 500 | **2,107.2** | 1,016.7 | 42 | 19 | 1 |
| `/purchases` | 812.2 | 2,181.7 | 2,190.1 | 900 | 936 | **2,524.0** | 999.5 | 33 | 10 | 1 |
| `/ledger` | 353.9 | 1,724.2 | 1,724.4 | 416 | 468 | **2,022.2** | 998.5 | 45 | 22 | 1 |
| `/purchases/new` | 172.1 | 186.5 | 205.4 | 300 | 300 | **517.5** | – | 34 | 10 | 3 |
| `/settings` | 130.1 | 144.3 | 162.8 | 220 | 268 | **519.5** | – | 41 | 16 | 3 |
| `/payments` | 367.7 | 1,690.2 | 1,697.9 | 484 | 484 | **1,982.0** | 985.2 | 33 | 10 | 1 |
| `/stores` | 416.4 | 2,263.9 | 2,268.6 | 520 | 520 | **2,491.8** | 1,450.1 | 33 | 10 | 1 |
| `/reports` | 679.4 | 1,985.6 | 1,988.0 | 800 | 800 | **2,484.3** | 1,023.3 | 41 | 18 | 1 |

### 4.3 Cold vs warm full loads (ms, median with p95)

| Route | Cold TTFB | Cold content | Warm TTFB | Warm content | n cold/warm |
|---|---:|---:|---:|---:|---:|
| `/` | 649.9 (662.3) | 2,089.7 (2,093.5) | 388.0 (539.3) | 2,107.2 (2,519.0) | 3/3 |
| `/purchases` | 786.4 (1,832.7) | 2,540.5 (3,520.1) | 812.2 (905.9) | 2,524.0 (2,553.3) | 3/3 |
| `/ledger` | 1,278.5 (3,925.8) | 3,055.9 (5,478.3) | 353.9 (630.9) | 2,022.2 (2,022.3) | 3/3 |
| `/purchases/new` | 125.7 (635.7) | 517.8 (1,099.5) | 172.1 (241.9) | 517.5 (518.6) | 3/3 |
| `/settings` | 156.9 (605.0) | 567.6 (1,019.5) | 130.1 (131.0) | 519.5 (570.7) | 3/3 |
| `/payments` | 389.9 | 2,478.3 | 367.7 | 1,982.0 | 1/1 |
| `/stores` | 391.6 | 2,939.2 | 416.4 | 2,491.8 | 1/1 |
| `/reports` | 390.7 | 1,974.0 | 679.4 | 2,484.3 | 1/1 |

The Ledger cold tail is a real outlier (one 3.93 s TTFB), not a stable median. With n=3, p95 equals the maximum; treat it as variance, not a precise percentile.

### 4.4 Repeated SPA tab switches

4 rounds × Home → Purchases → Ledger → Add Purchase → Settings → Home (20 transitions).

| Transition | n | First feedback median | Content median (p95) | Skeleton median | RSC Δ | Supabase Δ |
|---|---:|---:|---:|---:|---:|---:|
| `/` → `/purchases` | 4 | 30.9 | 1,515.6 (1,740.8) | 1,455.6 | 1 | 0 |
| `/purchases` → `/ledger` | 4 | 30.8 | 1,432.9 (1,754.4) | 1,365.2 | 1 | 0 |
| `/ledger` → `/purchases/new` | 4 | 31.0 | 31.0 (31.3) | – | 0 | 2 |
| `/purchases/new` → `/settings` | 4 | 30.8 | 180.6 (210.2) | 121.6 | 0 | 2 |
| `/settings` → `/` | 4 | 31.0 | 1,696.8 (1,770.6) | 1,635.2 | 1 | 0 |
| **Overall** | **20** | **31.0** | **1,042.5 (1,754.4)** | **1,425.4** | **1** | **0** |

Add Purchase is immediate (~31 ms) and Settings is fast (~181 ms). The three data-backed transitions (Home, Purchases, Ledger) show a skeleton for ~1.4–1.6 s and content at ~1.4–1.7 s. This is the dominant interactive bottleneck.

### 4.5 What the authenticated numbers prove

- **The static shell is fast; the data path is slow.** Add Purchase and Settings have ~0.13–0.17 s TTFB and ~0.52–0.57 s content. Data routes have ~0.35–0.81 s TTFB and ~2.0–2.5 s content.
- **LCP hides the real wait.** LCP is 220–936 ms because it captures the shell; meaningful content is ~2.0–2.5 s. Optimising LCP alone would not fix the perceived wait.
- **The client gate is real but not the whole story.** Post-`load` work adds ~310–360 ms on static shells and ~220–500 ms on data routes. The rest is JS/hydration, the client auth gate and rendering the server-provided data.
- **SPA navigation is not cached.** Repeated tab switches re-fetch RSC payloads (1–6 per transition) and show the skeleton again. First feedback is instant (~31 ms), but meaningful content is ~1.0–1.7 s.
- **The 4–5 s Purchases report is plausible on mobile.** On this desktop profile Purchases reaches content at ~2.5 s; a throttled mobile CPU/network adds the difference. The exact 4–5 s figure was not reproduced on this desktop run.

---

## 5. Bottleneck breakdown

### 5.1 Measured findings

| Finding | Evidence | Impact |
|---|---|---|
| Static server response is fast | Local `/login` 6.8 ms median; deployed `/login` 72.3 ms (edge cache HIT) | Server render of data-free pages is not the bottleneck |
| Supabase round trips are the latency floor | Auth TTFB 124.2 ms median; REST 140.5 ms median; p95 up to 1.18 s | Every sequential Supabase call adds ~0.1–0.15 s median |
| JS payload is large for mobile | 1,076 KB raw / 327 KB gzip; 258 KB + 224 KB largest chunks | Content gated on JS pays a multi-second cost on Fast 4G |
| Unauthenticated middleware is cheap | 0.1 ms `middleware.auth` without a session | Do not use unauth redirect TTFB as auth cost |
| Deployed version string matches local | Manifest `3.1.0`, SW `gt-v3.1.0`, same Supabase project | Version parity confirmed; commit parity not confirmed |
| Authenticated data routes take ~2.0–2.5 s to meaningful content | Warm full-load medians: Home 2.11 s, Purchases 2.52 s, Ledger 2.02 s, Payments 1.98 s, Stores 2.49 s, Reports 2.48 s | The dominant wait is after the static shell, not the server's static response |
| Authenticated static shells are much faster | Add Purchase 0.52 s, Settings 0.52 s; TTFB 0.13–0.17 s | Server data + client auth/hydration, not the shell, drive the difference |
| LCP underestimates the wait | LCP 220–936 ms vs meaningful content 2.0–2.5 s | Do not use LCP alone as the success metric |
| SPA data navigation keeps a skeleton ~1.4 s | 20 transitions: feedback 31 ms median, content 1.04 s median, skeleton 1.43 s median | Client navigation is fast to acknowledge but slow to meaningful content |
| Post-load client work is measurable | Add 312 ms, Settings 357 ms after `load`; data routes 223–496 ms after `load` | Client `RequireAuth`/hydration is on the critical path even when data is server-rendered |
| Desktop layout is stable and responsive | CLS 0; TBT 0 (no >50 ms long tasks) across all samples | Desktop CPU is not saturated; mobile CPU remains unmeasured |
| Browser makes few Supabase calls; server does the data work | Full loads: 1 Supabase resource on data routes, 3 on Add/Settings; RSC 10–22 | The bottleneck is server data/RSC plus client gating, not browser-side query fan-out |
| JS transfer bytes were not measurable in this profile | `transferSize` 0 for cached scripts; bundle analysis remains the source | Use the 327 KB gzip bundle figure; do not infer runtime JS transfer from this run |

### 5.2 Source-confirmed architectural findings (ranked)

These are confirmed by reading the code. They are not measured latency numbers.

**P0 — likely dominant**

1. **`RequireAuth` blocks server content on cold load.**  
   `src/app/(app)/layout.tsx` wraps all protected children in `RequireAuth`. `src/contexts/AuthProvider.tsx` initialises `loading = true`. `RequireAuth` returns `LoadingState` (“Checking session…”) while loading. On SSR the server renders that spinner, not the page; on the client it stays until `getSession()` resolves after JS loads and hydration.  
   **Measured evidence:** Add Purchase/Settings (no server data) reach content at ~0.52–0.57 s, with ~0.31–0.36 s after `load`. Data routes reach content at ~2.0–2.5 s, with ~0.22–0.50 s after `load`; the skeleton is visible for ~1.0 s on full loads and ~1.4 s on SPA data transitions. The server already has the data; the client gate and hydration are why it is not painted sooner.  
   **Effect:** meaningful content waits for JS + hydration + client auth, even though the server already fetched the data. It also makes the Phase 6b server-rendering work largely invisible on cold load.

2. **Duplicate `auth.getUser()` per navigation.**  
   `src/lib/supabase/middleware.ts` calls `supabase.auth.getUser()`, then every page under `src/app/(app)` calls `createClient()` + `auth.getUser()` again. `getUser()` validates the JWT with the Auth server; it is not a local cookie read.  
   **Measured evidence:** TTFB is ~0.13–0.17 s for static shells vs ~0.35–0.81 s for data routes. The deployed build has no internal `page.auth`/`db.*` instrumentation, so the exact split is not measured; the difference is consistent with extra server auth/data work, not proof of the duplicate call's share.  
   **Effect:** one avoidable Auth round trip (~125 ms median here) per document navigation, plus serverless cold-connection risk.

3. **No Suspense/streaming; all server data blocks the response.**  
   Only `src/app/(app)/loading.tsx` exists as a shared boundary. Pages await all service calls before returning JSX. There is no per-route streaming or partial shell.  
   **Effect:** TTFB-to-content includes the full data fan-out; no progressive paint.

**P1 — high impact as data grows**

4. **Dashboard/Reports over-fetch.**  
   `getDashboardData` and `getReportData` run four parallel calls: full range purchases with items, **all** open purchases with items, a store count, and an aggregate RPC. The RPC already supplies the summary; the full row sets are still fetched for recent/attention lists.  
   **Effect:** large payloads, JSON parse/CPU, and DB work proportional to history. Parallelism hides latency but not bytes or main-thread cost.

5. **Ledger initial fetch is unbounded.**  
   `CreditLedgerPage` calls `getPurchases({ range: "all", openOnly: true })` with no limit and `purchase_items (id, name)` embeds. Every open trip is fetched on first load.  
   **Effect:** grows without bound; no pagination or windowing.

6. **Purchase Details is sequential.**  
   `getPurchaseDetail` awaits `getPurchaseById(id)`, then queries `payments` by `purchase_id`. The payments query does not depend on the purchase row. Both are user-scoped by RLS.  
   **Safe to parallelise?** Yes, with one caveat: if the purchase does not exist, parallelising performs one unnecessary payments query. Correctness is unchanged if both results are awaited and `null` is returned when the purchase is absent. No cross-user exposure: RLS on `payments` is `user_id = auth.uid()`.

7. **Stores is sequential.**  
   `getStores` awaits the stores list, then `get_store_totals` RPC. The RPC is independent of the list.  
   **Effect:** one avoidable round trip on `/stores`.

8. **Search has no debounce.**  
   `PurchasesPage` passes raw `search` into `useAsync` deps; every keystroke runs `search_purchases` RPC **and** `fetchPurchasesByIds` (two round trips). Payments and Stores have the same pattern (Stores uses a filtered list query).  
   **Effect:** request storms while typing, main-thread churn, wasted DB work. Not measured.

9. **`count: "exact"` on list pages.**  
   Purchases and Payments request exact counts on every page query. At personal scale (<5k rows) this is modest, but it is unnecessary work on the hot path.

10. **No client cache, URL filter state or optimistic updates.**  
    `useAsync` refetches on remount/dependency changes; filters are component state, not URL state. Server actions perform **34 fixed path revalidations across the mutation set (5–7 per mutation)** plus one per settled purchase (paths preserved by the instrumentation refactor).  
    **Measured evidence:** repeated SPA tab switches to data routes re-fetch RSC (1–6 per transition) and show the skeleton again (~1.4 s median). Add Purchase is prefetched and immediate (~31 ms); Settings ~181 ms.  
    **Effect:** repeated tab navigation refetches; mutations wait for server round trip + broad revalidation before feedback.

11. **PWA does not cache navigations or data.**  
    The service worker precaches static assets and `/offline` only. It never caches navigation HTML or Supabase responses.  
    **Effect:** cold launch always needs network + auth + data; no offline read path.

**P2 — correctness / interaction / documentation**

12. **`animate-page` transform traps fixed descendants.**  
    `Page` uses `animate-page` with fill-mode `both`, retaining `translateY(0)`. Fixed dialogs and the Ledger selection bar live inside `Page`, so they are positioned relative to the transformed ancestor. No portal. This is a real interaction defect.

13. **Modal focus/scroll-lock gaps, sub-44px touch targets, SegmentedControl lacks arrow-key support.**  
    Source-confirmed accessibility gaps; not load-time issues.

14. **Four `Database` icons — finding needs correction.**  
    `SupabaseStatusSection` renders one Supabase integration row plus three functional status rows (Authentication, Database, Storage). Only the Supabase row is a brand; the other three are functional concepts. The earlier “replace four generic Database icons with official service marks” phrasing is imprecise: use the official Supabase mark for the Supabase row, and functional icons (key/shield, database, storage/cloud-off) for the other three. Do not put brand logos on non-brand rows.

15. **C10 cannot be reconciled.**  
    No `C10` exists in any persisted audit or findings file in the repository. The audit list was not committed, so C10 cannot be reconstructed or verified. This is a documentation gap; add the audit source to `docs/` or re-issue C10 explicitly.

16. **Version is duplicated in three places.**  
    `package.json`, `public/manifest.webmanifest`, and the service worker `CACHE_VERSION`, plus the displayed app version. Drift risk; not Phase 0.

17. **Auth architecture changes are not low-risk yet.**  
    The current security boundary is layered: middleware allowlist, page-level `getUser()`, RLS on `stores`/`purchases`/`purchase_items`/`payments`, an owner trigger that forces `user_id = auth.uid()` on insert, own-only policies, and `SECURITY INVOKER` RPCs that filter by `auth.uid()`. `claim_unowned_data` is `SECURITY DEFINER` and can claim null-owner legacy rows by design. Any auth change must preserve every layer; verify no null-owner rows remain and re-run the security checklist before calling it low-risk.

### 5.3 Measured vs source-confirmed

| Claim | Status |
|---|---|
| Static pages respond in single-digit ms locally | **Measured** |
| Deployed static `/login` ~72 ms from this network | **Measured** |
| Supabase Auth/REST round trips ~124/141 ms median | **Measured** |
| Bundle is 327 KB gzip JS | **Measured** |
| Deployed version is 3.1.0, same Supabase project | **Measured** |
| Authenticated production is reachable on the existing profile | **Measured** |
| Authenticated data content ~2.0–2.5 s; static shells ~0.52–0.57 s | **Measured** |
| SPA data skeleton ~1.4 s; first feedback ~31 ms | **Measured** |
| Post-load client work ~0.22–0.50 s | **Measured** |
| CLS 0 / TBT 0 on desktop | **Measured** |
| `RequireAuth` hides server content until client auth resolves | **Measured + source-confirmed** |
| Duplicate `auth.getUser()` per navigation | **Source-confirmed; exact share unmeasured** |
| Dashboard/Reports/Ledger over-fetch | **Source-confirmed; payload bytes not isolated** |
| Purchase Detail / Stores are sequential | **Source-confirmed** |
| Search has no debounce | **Source-confirmed; not re-measured** |
| 34 fixed path revalidations across the mutation set (5–7 per mutation) | **Source-confirmed** |
| The 4–5 s Purchases / ~2 s Ledger reports | **Partially measured:** desktop Purchases 2.52 s, Ledger 2.02 s; mobile 4–5 s not reproduced |
| Per-query server durations / hydration split | **Unmeasured** (deployed build lacks instrumentation) |
| Mutation/revalidation latency, PWA cold launch | **Unmeasured** (read-only constraint) |

---

## 6. Instrumentation changes already made

All instrumentation is development/staging-gated and logs only static labels, route paths, status codes, counts and durations. It never logs cookies, tokens, user ids, emails, search text or row data.

| File | Change | Gate |
|---|---|---|
| `src/lib/perf.ts` (new) | `perfEnabled`, `perfNow`, `logPerf`, `timed`, `serverTiming` | `PERF_INSTRUMENTATION=1` |
| `src/lib/supabase/middleware.ts` | Times `middleware.auth` and `middleware.total`; adds `Server-Timing`; logs path/status only | `PERF_INSTRUMENTATION=1` |
| `src/app/(app)/page.tsx` and `src/app/(app)/{purchases,ledger,payments,stores,reports}/page.tsx` | `page.auth` around `auth.getUser()`; `page.load` total | `PERF_INSTRUMENTATION=1` |
| `src/services/supabase/{ledger,purchases,payments,stores}.ts` | `timed` wrappers with static labels for list/page/search/detail/RPC queries | `PERF_INSTRUMENTATION=1` |
| `src/app/actions/{purchases,payments,ledger}.ts` | Auth/service/revalidate/total timing; revalidate helper preserves the exact original paths (34 fixed path calls across the set, 5–7 per mutation, + one per settled purchase) | `PERF_INSTRUMENTATION=1` |
| `src/components/perf/PerfProbe.tsx` (new) | Client marks: route commit, nav clicks, RSC/Supabase resource timing, long tasks, `window.__GT_PERF__` | `NEXT_PUBLIC_PERF_INSTRUMENTATION=1` |
| `src/app/layout.tsx` | Renders `PerfProbe` only when the client flag is `1` | `NEXT_PUBLIC_PERF_INSTRUMENTATION=1` |
| `src/components/layout/LoadingState.tsx` | Adds `data-perf-loading` marker for skeleton/spinner visibility | Always present, inert |
| `scripts/perf-baseline.mjs` (new) | Reproducible HTTP TTFB/payload/`Server-Timing` baseline; no credential handling | CLI |
| `scripts/perf-browser.mjs` (new) | Raw-CDP browser harness for cold/warm loads, LCP/CLS/TBT, JS transfer, route transitions, skeleton duration, search frequency | CLI |
| `docs/verification/perf-phase0-unauth.json` | Sanitised local unauth measurements | Artifact |
| `docs/verification/perf-phase0-prod-unauth.json` | Sanitised deployed unauth measurements | Artifact |
| `docs/verification/perf-phase0-prod-authenticated.json` | Sanitised authenticated full-load/SPA measurements | Artifact |

Removed during cleanup:

- `data-perf-state` marker from `AsyncContent` (unused).
- `scripts/perf-session-probe.mjs` (regular-profile cookie probe; deleted).
- Cookie-injection option from `perf-baseline.mjs` (never used; removed so the harness cannot handle credentials).

Authenticated measurement used a temporary AppleScript harness in the system temp directory. It addressed only the Grocery Tracker tab, read only performance entries and DOM text lengths, never read cookies/tokens/storage or unrelated tabs, did not sign out, and was deleted after the run. It was not added to the repository. The deployed build does not contain the app-level `PERF_INSTRUMENTATION` changes above, so authenticated server-side `page.auth`/`db.*` splits remain unavailable.

No auth, database, query, caching, UI, skeleton or navigation behaviour was changed. The action `revalidate` helper is a behaviour-preserving refactor; it emits the same paths in the same order.

**Important:** `perf-phase0-unauth.json` records `perfInstrumentationEnabled: false` because that field describes the harness process, not the server. The server was started with `PERF_INSTRUMENTATION=1`; the `Server-Timing`/log measurements came from that server.

---

## 7. Reproducibility

### Local production build / unauthenticated

```bash
# Instrumented production build
PERF_INSTRUMENTATION=1 NEXT_PUBLIC_PERF_INSTRUMENTATION=1 npm run build
PERF_INSTRUMENTATION=1 NEXT_PUBLIC_PERF_INSTRUMENTATION=1 npm start -- -p 3100

# HTTP baseline
node scripts/perf-baseline.mjs \
  --base-url http://127.0.0.1:3100 \
  --samples 9 \
  --out docs/verification/perf-phase0-unauth.json

# Public browser baseline (no auth)
node scripts/perf-browser.mjs \
  --no-auth \
  --base-url http://127.0.0.1:3100 \
  --runs 5 \
  --viewport mobile
```

### Authenticated production (existing profile)

Chrome 158 blocks CDP on the default profile, so the final authenticated run used the already-open Grocery Tracker tab with `View → Developer → Allow JavaScript from Apple Events`. The temporary harness:

- navigated only the Grocery Tracker tab;
- read `performance` entries, resource counts and DOM text lengths;
- never read cookies, tokens, storage, history or unrelated tabs;
- did not sign in or out;
- wrote `docs/verification/perf-phase0-prod-authenticated.json` and was deleted.

This is not a CI method: it depends on the user's existing authenticated profile and a per-profile Chrome setting. The setting can be disabled immediately after measurement.

Authenticated mode also exists in `perf-browser.mjs` (`--interactive`) for an isolated profile, but it **must not be run again until an allowlisted test identity is available**. It never exports cookies; it signs out through the UI and deletes its temporary profile. It was not used for the final run because the existing profile already had access.

---

## 8. Limitations

- **No authenticated local measurements.** Authenticated numbers are from the deployed app only. Local development and local production-build numbers are unauthenticated.
- **No per-query server durations on production.** The deployed build does not include the app-level `PERF_INSTRUMENTATION` changes, so `page.auth`, `page.load` and `db.*` cannot be separated. The duplicate `getUser()` and query fan-out remain source-confirmed, not server-timed.
- **"Cold" is document-cache cold, not full cold cache.** Unique query strings bypass the document cache; subresources may still be served from cache. True cold-cache and cold serverless start were not measured.
- **Single machine, single network, desktop only.** No throttled mobile CPU/network, no real-device Safari, ProMotion, GPU or touch measurements. The 4–5 s mobile Purchases report was not reproduced; desktop Purchases was 2.52 s.
- **Small samples.** Priority routes have n=3 cold + n=3 warm; secondary routes n=1. p95 with n=3 equals the maximum and should be read as range, not a stable percentile.
- **No mutation/revalidation latency.** The read-only constraint forbids create/edit/delete, so mutation round trips and the 34 revalidation paths are not timed.
- **No PWA cold launch.** The service worker was confirmed active (`controller: true`) but offline/cold-launch behaviour was not exercised.
- **JS transfer bytes were not measurable.** Cached scripts report `transferSize: 0`; use the 327 KB gzip bundle analysis, not this run, for payload size.
- **LCP is not a useful target here.** It captures the shell at 220–936 ms, while meaningful content arrives at ~2.0–2.5 s.
- **Timestamp/version caveat.** The deployed app is v3.1.0 but not commit-identical to local HEAD (`8542d23`, 6 commits ahead). Authenticated results describe the deployed build.
- **No screenshots or video** were captured, per instruction.
- **No commits, pushes, merges or deployments** were made.

---

## 9. Phase 1 implementation plan — Auth & bootstrap (revised)

**Correction to the earlier claim.** React `cache()` memoises only inside a single RSC render/request tree. The Next.js proxy (`src/proxy.ts` → `updateSession`) runs before the RSC render in a separate request context, so `cache()` cannot deduplicate the proxy's `auth.getUser()` against the server component's. The earlier "exactly one validation per document request" claim is withdrawn.

Actual validation counts:

| Path | Today | P1.1 safe baseline | Optional P1.1b header handoff |
|---|---:|---:|---:|
| Document navigation | proxy 1 + page 1 = **2** | proxy 1 + RSC 1 (shared) = **2** | proxy 1 + RSC 0 = **1** |
| Server action | proxy 1 + action 1 = **2** | proxy 1 + action 1 = **2** | proxy 1 + action 0 = **1** (if trusted) |
| Client SPA navigation | proxy 1 + RSC 1 = **2** | proxy 1 + RSC 1 = **2** | proxy 1 + RSC 0 = **1** |

The main Phase 1 win is therefore **not** the auth count. It is removing the client `RequireAuth` gate so server-rendered content is visible immediately. The auth-count reduction is optional and must be measured and security-reviewed separately.

### P1.1 — Shared server auth resolution (safe baseline)

- Extract the pure allowlist rule into `src/lib/auth/allowlist.ts` (same `ALLOWED_USER_IDS` / `ALLOWED_USER_EMAILS`, same id/email matching, same empty-env behaviour). Proxy and server tree both use it.
- Add `src/lib/supabase/server-auth.ts` (server-only):
  - `getRequestAuth()` — `cache(async () => { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); return { supabase, user }; })`.
  - `requireAllowedUser()` — calls `getRequestAuth()`; no user → `redirect("/login")`; not allowlisted → `redirect("/blocked")`; returns `{ supabase, user }`.
  - `requireAllowedUserForAction()` — returns a typed `{ ok: false, error }` instead of redirecting, for server actions.
- `(app)/layout.tsx` calls `requireAllowedUser()` once and passes a minimal `initialUser` (id/email only, never tokens) to the client shell.
- **Every** `(app)/**/page.tsx` calls `requireAllowedUser()` at the top, even though the layout does. `cache()` makes it free inside the same RSC render. This is mandatory because layouts persist across client navigation and are not re-executed.
- **Every** server action calls `requireAllowedUserForAction()` before parsing input or touching data. No action relies on the layout or proxy alone.
- Server-side service functions receive the authenticated `supabase` client from `requireAllowedUser()`; they must not create a global protected client. Browser service calls remain RLS-scoped.

**Acceptance:** proxy still validates and enforces the allowlist; the RSC tree validates once per render and shares it across layout/pages; every page and action independently denies without a user; RLS is unchanged.

### P1.2 — Remove the SSR content gate (high impact)

- Keep the proxy gate. Replace `RequireAuth`'s blocking "Checking session…" screen with a non-blocking `SessionBoundary`:
  - render children immediately because the server already authorised the request;
  - subscribe to `onAuthStateChange`; on `SIGNED_OUT` or refresh failure, clear client state and `router.replace("/login")`;
  - never gate the initial paint on client `loading`.
- Seed `AuthProvider` with `initialUser` from the server, set `loading = false`, and hydrate the full session in the background.
- **Acceptance:** authenticated HTML contains the page's real content; no flash of protected UI; sign-out/expiry still redirects; blocked/unauthenticated behaviour unchanged.
- **Risk:** layout persistence. A client navigation to a page whose RSC request is rejected must redirect from the **page-level** check, not the layout.

### P1.3 — Session lifecycle hardening

- **Proxy:** if `getUser()` fails because the refresh token is invalid/expired, clear Supabase auth cookies and redirect protected routes to `/login?reason=expired`. Never render protected content.
- **RSC:** `requireAllowedUser()` handles no user and revoked allowlist on every page render, including client navigations that re-fetch a page.
- **Client:** handle `SIGNED_OUT`, `TOKEN_REFRESHED` and refresh failures; clear session state and redirect. Add a lightweight `visibilitychange`/`focus` session check (`/api/session` returning only `{ allowed: boolean }`) so revoked access does not leave stale protected content on screen indefinitely.
- **Sign-out:** use a server route/action that calls `supabase.auth.signOut()` and clears cookies on the response, then clear client state and `router.replace("/login")`. Verify cookie flags; do not rely on client-only clearing.
- **Caches:** no protected HTML/data in the service worker (already true). Any future client cache is keyed by user id and cleared on sign-out/user change.

**Acceptance:** expired session, failed refresh, revoked allowlist and sign-out all stop protected rendering and remove visible protected data.

### P1.4 — Independent enforcement and security verification

- Data access: server-only services require the authenticated client; browser services rely on RLS. Add a typed `AuthError`.
- Tests:
  - unit: allowlist id/email/case/empty-env semantics; callback `next` same-origin restriction;
  - integration: unauthenticated page/action → `/login` or typed error; non-allowlisted → `/blocked`; allowlisted → render/action;
  - layout-persistence test: direct RSC navigation with an expired/revoked session never renders protected content;
  - RLS: read-only SQL assertions for policies on `stores`, `purchases`, `purchase_items`, `payments`; owner trigger; `SECURITY INVOKER` RPCs; no null-owner rows; no service-role key in app code;
  - session: expired cookie, revoked refresh token, allowlist removal, sign-out mid-session.
- **Acceptance:** allowlist and RLS diffs are empty; all negative tests pass.

### Optional P1.1b — One total validation (separate approval only)

- Proxy, after `getUser()` and the allowlist check, strips inbound `x-gt-*` headers and sets `x-gt-user-id`, `x-gt-user-email`, `x-gt-auth: verified` on the request.
- RSC reads `headers()` and trusts them only when `x-gt-auth` is present; otherwise denies. Actions either trust the same verified header or validate independently.
- This removes the RSC `getUser()` network call but creates a trust boundary. Required proof: the matcher covers every protected route/action; inbound spoofed headers are stripped and tested; protected pages are never statically generated; headers never reach the client; missing header fails closed.
- Do **not** bundle this with P1.1/P1.2. Measure the safe baseline first; pursue only if the auth round trip remains a measured bottleneck.

### Sequencing

`P1.1` → `P1.2` → `P1.3` → `P1.4`. Land P1.1 and P1.2 as separate commits. P1.2 is independently revertible if client fetch races appear.

### What Phase 1 deliberately does not do

- No query rewrites (Dashboard/Reports fan-out, Ledger limit, detail parallelisation, exact counts) — Phase 3.
- No streaming/Suspense/skeleton redesign — Phase 2.
- No client cache, debounce, URL state or optimistic updates — Phase 4.
- No UI redesign, motion, PWA or accessibility work — Phases 5–9.

---

## 10. Stop for approval

Phase 0 is complete. Authenticated production measurements were captured read-only from the existing Chrome profile. No auth, database, query, caching, UI, skeleton or navigation behaviour was changed, and no commits, pushes, merges or deployments were made.

Awaiting approval before any Phase 1 implementation. Phase 1 has not been started.
