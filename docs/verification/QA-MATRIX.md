# Browser and PWA QA Matrix — v3.0.0 baseline

Captured: 2026-12-02  
Commit: `3a978ce` (v3.0.0)

Status values: **PASS**, **FAIL**, **UNVERIFIED**.  
A flow is PASS only when it was actually exercised. Anything requiring a signed-in browser, a real device, or Cache Storage inspection is UNVERIFIED until the owner runs it.

No real financial records, credentials, cookies, or tokens are recorded here.

## Environment coverage

| Environment | Status |
|---|---|
| Desktop Chrome 1440×900 | UNVERIFIED (signed-in flows) |
| Chrome emulation Pixel 7 | UNVERIFIED |
| Chrome emulation iPhone 14 Pro | UNVERIFIED |
| 320px width stress | UNVERIFIED |
| Real installed Android PWA | UNVERIFIED — required before production release |
| iOS Safari / installed PWA | UNVERIFIED — required before production release |

## Functional flows

| # | Flow | Baseline status | Notes |
|---|---|---|---|
| 1 | Logged-out deep link → `/login` | PASS | `curl` to `/`, `/purchases`, `/ledger`, `/stores`, `/payments`, `/reports` all returned `307 → /login` with no cookie. |
| 2 | Google login → intended page | UNVERIFIED | Requires interactive OAuth. |
| 3 | Dashboard range switch, refresh, back/forward | UNVERIFIED | Requires session. |
| 4 | Purchases range/status/search/pagination/back | UNVERIFIED | Requires session. |
| 5 | Add purchase paid/partial/credit + validation | UNVERIFIED | Requires session. |
| 6 | Detail: payment, edit, delete/confirm | UNVERIFIED | Requires session. |
| 7 | Ledger open balances + settle | UNVERIFIED | Requires session. |
| 8 | Stores list/search/detail | UNVERIFIED | Requires session. |
| 9 | Payments list/search/pagination | UNVERIFIED | Requires session. |
| 10 | Reports range switch | UNVERIFIED | Requires session. |
| 11 | Settings theme toggle + sign out | UNVERIFIED | Requires session. |
| 12 | Blocked user path | UNVERIFIED | Requires a blocked account; allowlist must not be changed for testing. |
| 13 | Offline banner, navigation, `/offline` | UNVERIFIED (real network loss); PASS (browser, Phase 9) | Stopping the local server and navigating rendered the styled `/offline` page with the banner copy. Real airplane-mode/cellular transition still needs the owner. |
| 14 | PWA install, launch, shortcut, upgrade | UNVERIFIED | Requires real device/browser. Worker waiting→explicit-activation handshake is verified in Phase 9. |
| 15 | Sign out → Back; sign out → refresh; tab A → tab B | UNVERIFIED | Requires session and browser bfcache inspection. |
| 16 | 320px overflow, keyboard focus in sheets | UNVERIFIED | Requires browser viewport testing. |
| 17 | Supabase responses not served from disk/memory cache | UNVERIFIED | Requires signed-in DevTools Network panel. |

## Cache and security checks

| Check | Baseline status | Notes |
|---|---|---|
| Public `/login` and `/offline` cache headers | PASS | `s-maxage=31536000`, data-free static pages. |
| `/sw.js`, manifest revalidation headers | PASS | `public, max-age=0` observed locally; Vercel adds `must-revalidate`. |
| SW Cache Storage contains no HTML | PASS (code inspection + browser, Phase 9) | Navigation responses are network-only; the build-scoped cache contains `/offline`, its static chunks and icons. No `/login`, app route, auth or Supabase path. |
| Old cache purged on SW upgrade | PARTIAL (Phase 9) | Cache name is now `gt-<build id>`; `activate` deletes older `gt-*` caches. Waiting→explicit activation verified in Chrome. A real installed-app upgrade still needs the owner. |
| Supabase requests bypass SW | PASS (code inspection) | `isSupabaseRequest` returns early. |
| Supabase REST not cached by CDN | PASS (live header check) | `cf-cache-status: DYNAMIC` on `/rest/v1/purchases`. |
| Anon REST cannot read app tables | PASS | `stores`, `purchases`, `purchase_items`, `payments` all returned `[]`; `get_ledger_summary` returned `401 permission denied`. |
| RLS policies scope by `auth.uid()` | PASS (static) | All four tables have per-operation `user_id = auth.uid()` policies. |
| Two-account browser isolation | UNVERIFIED | Single-user allowlist; must not be modified for testing. |
| Authenticated HTML is `private, no-store` | PASS (Phase 6) | Measured on all six data routes in an isolated throwaway copy with auth bypassed only there: `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`, no `s-maxage`. The repository's auth was not modified. |
| Four list routes are dynamic | PASS (Phase 6) | Build table: `/purchases`, `/ledger`, `/stores`, `/payments` are `ƒ`. |
| No financial data in an unauthenticated response | PASS (Phase 6) | No cookie: all app routes return `307 → /login` with an empty body. |
| List data visible with JavaScript disabled | UNVERIFIED | Requires a signed-in browser to load the server HTML. |
| Per-route tab titles | PASS (Phase 7) | Server HTML titles verified for `/purchases`, `/purchases/new`, `/ledger`, `/stores`, `/payments`, `/reports`, `/settings`, matching the previous client titles. Client-navigation duplicate-title/hydration warnings: UNVERIFIED. |
| Typed routes build | PASS (Phase 7) | `typedRoutes: true`; 3 prop types changed to `AppHref` (one alias, 0 casts); `next typegen && tsc` clean. |
| Manifest parses and stays installable | PASS (Phase 9) | `Page.getAppManifest` reports no errors and `Page.getInstallabilityErrors` is empty; name, short_name, start_url, display, colours, 192/512 + maskable icons and shortcuts present. |
| Installed-app long-press shortcuts | UNVERIFIED | Requires a real Android install; no device available. |
| Vercel CDN does not `HIT` authenticated HTML | UNVERIFIED | Requires deployment/session; no deployment performed. |
| Mutation then back navigation shows fresh totals | UNVERIFIED | Requires a signed-in browser. |
| Back navigation after sign-out shows no data | UNVERIFIED | Requires browser; Chrome cookie-change bfcache eviction is the hypothesis to test. |
| Sign-out clears local session before UI navigates | PASS (code inspection, Phase 3) | `signOut()` verifies via `getSession()` that no session remains; navigation happens only when `localCleared` is true. Runtime browser check: UNVERIFIED. |
| Failed local sign-out is surfaced, not swallowed | PASS (code inspection, Phase 3) | Settings shows "Sign-out failed — try again" and stays put; blocked page shows the same state. Runtime check: UNVERIFIED. |
| Production dependency audit | PASS (Phase 3) | `npm audit --omit=dev` reports 0 vulnerabilities; full audit 0 after Phase 3b. |
| Dashboard/Reports skip duplicate initial fetch | PASS (code inspection, Phase 5) | `useAsync` accepts `initialData` and skips only the first load; `reload()` and dependency changes still fetch. Runtime request-count check: UNVERIFIED. |

## Financial checks

| Check | Baseline status | Notes |
|---|---|---|
| Synthetic fixture arithmetic | PASS | `src/services/financial-invariants.test.ts` (5 tests). |
| Live UI totals vs golden record | UNVERIFIED | Requires owner signed-in capture. |
| Payment history sum vs amountPaid | UNVERIFIED | Requires owner signed-in capture. |
| Ledger open total vs sum of open balances | UNVERIFIED | Requires owner signed-in capture. |

## Phase 10 release gate

Executed 2026-12-09 at `bddb9c1` on Node 24.16.0. Full detail:
`PHASE10-FINAL-VERIFICATION.md`.

| Check | Status | Notes |
|---|---|---|
| Typegen + TypeScript | PASS | `next typegen` and `tsc --noEmit`. |
| ESLint | PASS | No warnings suppressed. |
| Full test suite | PASS | 269 tests in 22 files. |
| Production build | PASS | 17 routes generated; expected dynamic/static split. |
| Dependency audit | PASS | 0 vulnerabilities, full tree and production-only. |
| Canonical version | PASS | `package.json`/lock `4.0.0`; Settings reads `NEXT_PUBLIC_APP_VERSION`; no manifest/SW release copy. |
| Impeccable source scan | PASS | 0 anti-patterns over 166 files; 3 advisories. |
| Impeccable public-page scan | PASS | 0 anti-patterns on `/login`, `/blocked`, `/offline`. |
| Local production TTFB | PASS | Public routes 3.3–4.5 ms warm; unauth app routes still `307 → /login`. |
| Purchase edit uses server client | PASS | Regression test asserts two reads and one write through the injected client. |
| Payments search uses server client | PASS | Fixed latent missing-client call; covered by query tests. |
| `/version` build identity | PASS | Returns `{"buildId":"bddb9c1868ef"}` with `no-store`. |
| SW cache/build identity | PASS | `gt-<build id>` cache; new build replaces old cache on activate. |
| Update detection/activation | PASS (code + Phase 9 browser) | Waiting worker, explicit Reload, no auto-reload. |
| Real-device install/update | UNVERIFIED | Requires owner device. |
| Deployed production performance | UNVERIFIED | Requires deployment; no numbers claimed. |
| Two-account RLS isolation | UNVERIFIED | Single-user allowlist. |
| Production allowlist env | UNVERIFIED | Must confirm both lists are set (or intentionally disabled). |
