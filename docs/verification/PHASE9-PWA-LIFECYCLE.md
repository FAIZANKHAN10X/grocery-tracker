# Phase 9 — PWA lifecycle and native app reliability

Status: **implemented locally, awaiting device approval. Not pushed, merged or
deployed. Phase 10 not started.**

Base: `65a257e feat(motion): add native interaction and motion language`

No financial logic, authentication, SQL, migrations, RPC, RLS, query/caching or
route changes. No new dependencies. No System Ledger composition, Phase 8
motion, or elastic dock geometry/physics/hit targets were changed.

## 1. Audit findings

| Finding | Why it mattered | Action |
|---|---|---|
| The service worker hardcoded `CACHE_VERSION = "gt-v3.1.0"`. | A redeploy that kept the release number would keep serving the previous static cache, and the version had to be bumped in two files. | The cache is now `gt-<build id>`; the worker reads the id from its registration URL. |
| `/manifest.webmanifest` was cache-first like a hashed chunk. | An installed app could keep old icons, colours or shortcuts indefinitely. | The manifest is network-first with a cached fallback. |
| Install precached only the `/offline` HTML, not the chunks it references. | If the user had never visited `/offline` online, the fallback could render unstyled or broken. | Install fetches `/offline`, caches the document, parses its same-origin `/_next/static/*` references and caches those too; a self-contained inline fallback covers failure. |
| Install called `skipWaiting()` unconditionally and `activate` claimed clients. | A deployment took effect without asking, while old-page chunks could already be gone. | New workers install and wait. The page offers one reload action; `SKIP_WAITING` is sent only then. |
| No update detection after a long-lived installed session. | The PWA could stay on an old deployment until a manual force-quit. Re-checking the old static worker URL cannot work: only the registration query changes per build. | Added a public, no-store `/version` endpoint returning the deployed build id. Resume/focus/online/pageshow compare it with the running build and register the newer worker. Throttled to once per 30 minutes; no timer or polling. |
| No update communication existed. | Users could not tell an update was ready, and had no safe way to apply it. | Added a minimal System Ledger banner with a 44px Reload action, one line of copy and a clear unsaved-changes warning. |
| An update could race a purchase/payment submission. | Reloading mid-mutation is the one data-loss case worth preventing explicitly. | Reload is never automatic. The banner also refuses while a form/dialog is `aria-busy`, and submit surfaces now publish that state. |
| The manifest carried `"version": "3.1.0"`; the worker carried the same release version. | Three copies of a release number that Phase 10 must own. | Removed the manifest copy. `package.json` remains the only release version; Settings still reads `NEXT_PUBLIC_APP_VERSION` from it. Build freshness is separate. |
| `ThemeScript` set the dark class before paint but did not update `theme-color` metas. | When the in-app preference differed from the system, the status bar could use the wrong colour until hydration. | The pre-paint script now applies the same canvas colour to every `theme-color` meta, using constants shared with `lib/theme.ts`. |
| Offline copy promised “the app shell you already loaded still works”. | Navigations are intentionally network-only, so that promise was no longer accurate. | The page states plainly that nothing is stored while offline and offers “Reload app”. |
| The offline banner owned its own online/offline listeners. | The new update banner needs the same signal. | Extracted `useOnlineStatus`; behaviour is unchanged. |

Deliberately **not** changed: navigation caching (still network-only), financial
data caching (none added), offline mutation queues (none added), Router Cache
`staleTimes`, the in-memory session cache, auth revalidation, and the dock.

## 2. Update lifecycle

1. `next.config.ts` derives one build id from `NEXT_PUBLIC_APP_BUILD_ID`, a
   Vercel deployment id, the deployed commit SHA, or local `HEAD` in that
   order. `generateBuildId` and `NEXT_PUBLIC_APP_BUILD_ID` share it.
2. The page registers `/sw.js?v=<build id>` with scope `/`.
3. A long-lived page compares its build id with the public, no-store
   `/version` endpoint on resume/focus/online/pageshow (at most every 30
   minutes). If the deployment id differs, it registers the new worker URL.
   This matters because the static worker bytes do not change per deploy; only
   the query does, so re-checking the old URL alone would never find it.
4. A changed build installs a new worker. It does **not** activate while the
   old page is still controlled.
5. The registrar marks the update ready. `UpdateBanner` appears once, online
   only, saying the reload discards unsaved changes.
6. Tapping Reload checks for a busy form/dialog. If none, the page sets a
   session flag, posts `SKIP_WAITING`, and reloads exactly once on
   `controllerchange`. A four-second fallback reload prevents a stuck button.
7. Other open tabs do not reload; they adopt the new worker on their next
   document load.

There is no automatic reload, no repeated prompt, and no reload loop. A first
install (no previous controller) never shows the banner.

## 3. Caching contract

| Request | Handling |
|---|---|
| `/_next/static/*`, icons, fonts | Cache-first inside the current build cache; content-hashed or stable. |
| `/manifest.webmanifest` | Network-first; cached copy only as an offline fallback. |
| `/version` | Network-only; `no-store` JSON `{ buildId }`, no user data. |
| `/offline` + its static chunks | Precached at install; inline data-free fallback if absent. |
| Navigations (`request.mode === "navigate"`) | Network-only. Offline falls back to `/offline`. |
| RSC payloads, data routes, auth routes | Not intercepted; no cache. |
| Supabase REST/auth/realtime/storage/functions | Bypassed before any cache logic. |
| Non-GET (mutations) | Bypassed. |
| Cross-origin assets | Bypassed. |

On activation, only caches beginning with `gt-` that are not the current
version are deleted. Auth and financial responses never enter Cache Storage, so
an offline response cannot present itself as a current balance.

## 4. Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | 22 files, 268 tests pass |
| `npm run build` | pass, 17 routes |
| Manifest static contracts (`src/lib/pwa.test.ts`) | pass |
| Update-store contracts | pass |
| Elastic navigation regression tests | pass, untouched |
| Impeccable `detect --changed` | 0 anti-patterns on 22 changed files |
| Impeccable `detect src` | 0 anti-patterns; same 2 intentional spring advisories as Phase 8 |

### Non-authenticated headless Chrome instrumentation

Production `next start` on `localhost:3111`, fresh Chrome profile, no signed-in
account and no Google flow.

| Probe | Result |
|---|---|
| `Page.getAppManifest` | errors `[]`; name, short name, start URL, scope and colours parsed |
| `Page.getInstallabilityErrors` | `[]` |
| Worker registration | `scope: /`, `active: activated`, page controlled |
| Cache Storage keys | one `gt-<build id>` cache |
| Cached paths | `/offline`, its JS/CSS chunks, favicon and icons only |
| Forbidden cached paths | none (`/login`, app routes, `/rest/v1`, `/auth/`) |
| `/offline` cached response | `200 text/html; charset=utf-8` |
| Offline navigation (server stopped, navigate to `/purchases`) | styled offline page, title “Offline · Grocery Tracker”, one stylesheet, “Reload app” |
| Reconnected navigation | live login document returns |
| `/version` | `200` JSON `{ "buildId": "<build id>" }`, `Cache-Control: no-store` |
| Simulated new deployment (mocked `/version`, 31-minute clock advance, `focus`) | new worker registered at the new build id, reached `installed` / `waiting`, active worker unchanged, no `controllerchange` |
| Explicit `SKIP_WAITING` | `controllerchange` fired, waiting worker gone |
| Cache cleanup after activation | only the new `gt-<build id>` cache remained |
| Light preference on a dark system | `dark` class absent, `theme-color` `#f2f2f7`, body `rgb(242,242,247)` before hydration finishes |
| Dark preference | `dark` class present, `theme-color` `#000000`, body black |
| `/sw.js` headers | `application/javascript`, `public, max-age=0` |
| `/manifest.webmanifest` headers | `application/manifest+json`, `public, max-age=0` |

This is browser instrumentation on a public surface. It proves registration,
cache contents, offline fallback, the waiting/activation handshake and pre-paint
theme colours in a real engine. It is **not** a physical-device install, an
authenticated render, or an update applied over an existing home-screen app.

## 5. Preserved contracts

- System Ledger identity, screen composition and the approved dock motion are
  untouched. The update banner uses existing tokens, `.tap` and a 44px target.
- Financial calculations, validation, RPCs and RLS are untouched.
- Authentication, allowlist, cookies, sign-out verification and the
  `/auth/session` revalidation endpoint are untouched.
- Router Cache `staleTimes`, the in-memory session cache, its epoch/invalid
  rules and identity clearing are untouched.
- Overlay focus trapping, restoration, scroll lock, Escape/backdrop rules and
  submission guards are untouched. `Overlay` gained only an optional `busy`
  state for `aria-busy`.
- No financial data is cached, queued or replayed offline.
- No polling, background sync, new rAF loop or new dependency was added.

## 6. Files

Changed: `next.config.ts`, `public/manifest.webmanifest`, `public/sw.js`,
`src/lib/theme.ts`, `src/components/theme/ThemeScript.tsx`,
`src/components/pwa/ServiceWorkerRegister.tsx`,
`src/components/pwa/OfflineBanner.tsx`, `src/layouts/AppLayout.tsx`,
`src/components/ui/Overlay.tsx`, `src/components/feedback/ConfirmDialog.tsx`,
`src/components/auth/ClaimUnownedDataDialog.tsx`,
`src/components/purchases/EditPurchaseSheet.tsx`,
`src/components/purchases/RecordPaymentSheet.tsx`,
`src/screens/AddPurchasePage.tsx`, `src/app/offline/page.tsx`,
`src/lib/supabase/middleware.ts`, `DESIGN.md`,
`docs/verification/PRERELEASE-CHECKLIST.md`.

Added: `src/components/pwa/UpdateBanner.tsx`,
`src/hooks/useOnlineStatus.ts`, `src/lib/pwa/update-state.ts`,
`src/lib/pwa/update-state.test.ts`, `src/lib/pwa.test.ts`,
`src/app/version/route.ts`, `src/app/version/route.test.ts`.

## 7. Not verified here — manual pre-release

- Real Android and iOS installation from the deployed origin; icon masking,
  long-press shortcuts, and update over an existing installed app.
- Authenticated update banner appearance and the busy-form guard at 320–430px,
  light and dark.
- iOS standalone status bar in both themes; Android splash background in dark
  mode (the manifest `background_color` is a single static value and cannot
  follow the in-app preference — this is a platform limitation).
- Sheet use with the keyboard open, safe areas and overscroll on hardware.
- True offline transitions on cellular/Wi-Fi loss rather than a stopped local
  server; captive portals.
- Resume/expiry timing against a real Supabase session over a long background
  period.
- Safari service-worker update timing and bfcache behaviour.
- Frame/layer/memory cost of the precached offline document on low-end devices.

The authenticated update banner was not rendered in this harness; its store is
unit-tested and the worker handshake is browser-tested. That split is disclosed
rather than presented as a full end-to-end device proof.
