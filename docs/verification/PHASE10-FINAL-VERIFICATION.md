# Phase 10 — Final Verification and Production Release Preparation

Date: 2026-12-09  
Branch: `feat/nav-motion`  
Code under test: `bddb9c1` (verification changes committed on top)  
Base: `main` @ `3a978ce` (v3.0.0)  
Environment: macOS (darwin x64), Node v24.16.0, npm 11.13.0

Status: **v4.0.0 approved and applied. Release commit created locally.
Nothing was pushed, merged or deployed.**

Legend: **PASS** = executed and observed in this environment. **UNVERIFIED**
= needs a signed-in browser, a real device or a deployment; not claimed as
passing.

---

## 1. Repository audit

| Check | Result |
|---|---|
| Working tree before verification | Clean at `bddb9c1` |
| Merge base with `main` | `3a978ce` — no conflicting history |
| Commits in release | 34 |
| Diff vs `main` | 183 files, +24,709 / −4,137 |
| File changes | 84 added, 80 modified, 14 deleted, 5 renamed |
| Tracked secrets | None found. Only `.env.example` placeholders and documented anon-key handling. `.env.local` is ignored. |
| Tracked dotfiles | `.env.example`, `.github/workflows/ci.yml`, `.gitignore`, `.nvmrc` |
| Generated artifacts | `next-env.d.ts` untracked (Next regenerates it); `supabase/.temp` removed from tracking; `graphify-out/` ignored |
| Temporary files / backups | None found (`*.bak`, `*.old`, `*.tmp`, `*.orig`, editor backups) |
| Debugging leftovers | Only the documented, environment-gated Phase 0 perf probe and scripts |

Deleted files are intentional: the client-side auth gate (`RequireAuth`), the
old `TopBar`, the old `app/(app)/loading.tsx` (replaced by per-route
skeletons), tracked Supabase CLI temp files and `next-env.d.ts`.

The pre-existing `supabase/proposals/phase3-optional.sql` remains a review
artifact. It is explicitly **not a migration, not applied**, and is retained
because the pre-release checklist still references it for any future database
work. No proposal was applied in this release.

The stale `docs/verification/RELEASE-REPORT.md` from the abandoned
`chore/modernize-3.1` line was removed; it described an earlier 88-test
snapshot and referenced commit hashes outside this history. This document and
`RELEASE-NOTES-4.0.0.md` supersede it.

---

## 2. Functional regression review — financial correctness first

No destructive database operation and no real test transaction were performed.
The review combined code reading, the transactional SQL migrations and the
automated financial tests.

### Confirmed defect found and fixed

**`updatePurchase` read through the wrong Supabase client.** In
`src/services/supabase/purchases.ts`, the server action path injected the
request-scoped server client, but the initial "does this purchase exist?" read
and the final reload called `getPurchaseById(id)` without that client. The
fallback is the browser client proxy. In a Node server action that client has
no cookie access, so the read carries no user session and RLS returns no row.
Result: editing a purchase's store, date or notes could fail with
“Purchase not found.” This bug predates the overhaul (present in `main`).

Fix: pass the injected `db` to both reads. Added a regression test in
`src/services/supabase/phase3-query.test.ts` that asserts the injected client
performs both reads and the write.

**Payments search read through the wrong client.** When the client parameter
was added to `fetchPaymentsByIds`, the search branch of `getPayments` kept
calling it without the client, so a server-injected search would again lose
its session. Fixed by passing `db`. This path is currently exercised by tests
rather than a screen, so it is a latent defect rather than a live regression.

### Areas reviewed

- Auth: allowlist decision, proxy gate, per-page guard, per-action guard,
  sign-out local-session verification, request-scoped `getUser()` cache.
- Purchases: create (atomic RPC), update (meta patch + atomic item
  replacement), delete, detail read, pagination, search, range bounds.
- Payments: record, delete, list, search, purchase joins, pagination.
- Ledger: open balances, summary RPC + fallback, dashboard/report
  aggregation, deterministic pagination, selection summary, settle RPC.
- Stores: totals RPC + fallback, detail, purchase/payment joins.
- SQL: `create_purchase_with_items`, `record_payment`, `delete_payment`,
  `replace_purchase_items`, `resync_purchase_settlement`,
  `settle_purchases`, `get_store_totals`, `search_purchases`,
  `search_payments`. All are `security invoker` with RLS ownership, and all
  money recomputation is server-side and transactional.
- Financial invariants and query/pagination tests (including the new
  regression test).

### Result

- No other missing client propagation was found in the server-action paths.
- No client-side optimistic money update exists.
- No schema migration is pending for this release.
- The three standalone item helpers and the store create/update/delete
  services are unused pre-existing API surface; they were left untouched
  rather than removed in a release-verification pass.

---

## 3. Visual and interaction review

Target documents: `PRODUCT.md`, `DESIGN.md`, the Impeccable skill.

- `impeccable detect` over 166 source files: **0 anti-patterns**.
- `impeccable detect` over the running public pages `/login`, `/blocked`,
  `/offline`: **0 anti-patterns**.
- Advisory notes (not failures, no change made):
  - spring easing on the elastic dock and the login card pop — both are the
    approved Phase 8 motion language;
  - one single-word last line on `/blocked` — a minor typographic straggler
    on a data-free public page, not a release blocker.
- No confirmed visual defect was found. No design token, layout, motion or
  copy change was made in Phase 10; the approved design is preserved.
- Authenticated screens could not be scanned with the element-level rules
  because that needs the owner's signed-in browser. That remains manual.

---

## 4. Performance comparison

Phase 0 baseline: local production build on port 3100, 9 samples, 2026-12-04.
Phase 10: local production build on port 3200, 7 samples, 2026-12-09.
Both runs used `next build && next start`, no network throttling, no perf
instrumentation. Neither is a deployed-production measurement.

| Route | Phase 0 warm median | Phase 10 warm median | Phase 0 bytes | Phase 10 bytes |
|---|---:|---:|---:|---:|
| `/login` | 6.8 ms | 4.5 ms | 9,831 | 10,341 |
| `/offline` | 4.0 ms | 3.7 ms | 11,001 | 10,585 |
| `/blocked` | not measured | 3.5 ms | — | 20,607 |
| `/version` | not present | 3.3 ms | — | 26 |

Unauthenticated app routes (`/`, `/purchases`, `/ledger`, `/payments`,
`/stores`, `/reports`, `/purchases/new`, `/settings`) still return
`307 → /login` with a 6-byte body in about 1.8–2.1 ms warm. No protected data
or HTML is returned.

Bundle: `.next/static` is **1.3 MB** (baseline 1.2 MB, about +8%); the largest
JS chunk is **264 KB** (baseline 248 KB). The increase is consistent with the
added motion, skeleton and PWA code.

These numbers are local and dominated by sub-10 ms noise. They must not be
presented as a percentage speed-up, as deployed latency, or as evidence of
scroll smoothness. Authenticated page performance, LCP/INP, real-device frame
timings and Vercel edge latency remain **UNVERIFIED**.

Raw evidence: `docs/verification/perf-phase10-local.json`.

---

## 5. PWA release-safety review

| Concern | Verdict | Evidence |
|---|---|---|
| Build identity | PASS | `next.config.ts` resolves one build id from an explicit env override, Vercel deployment id, Vercel commit SHA or local git SHA, and exposes it as `NEXT_PUBLIC_APP_BUILD_ID`. Build `bddb9c1868ef`. |
| Rebuild identity | PASS | A rebuild of the same commit on Vercel gets a distinct `VERCEL_DEPLOYMENT_ID`; cache and script URL change even when the release version does not. |
| Version source | PASS | `package.json` is the only release version. Settings reads `NEXT_PUBLIC_APP_VERSION` derived from it; the manifest carries no version. |
| Update detection | PASS (code + Phase 9 browser) | Visibility/focus/online/pageshow checks at most every 30 min; no polling. The page compares its inlined build id with the public `no-store` `/version` endpoint. |
| Update activation | PASS (code + Phase 9 browser) | New worker waits; only the banner's Reload posts `SKIP_WAITING`. No automatic `skipWaiting`. |
| Reload loop | PASS | Reload requires the `sessionStorage` flag, which is cleared before reload; the controller-change handler is the only automatic reload. Phase 9 exercised the handshake once. |
| Background resume | PASS (code) | `SessionBoundary` revalidates on focus/visibility after a throttle; expired session clears memory and replaces the document. Real backgrounding is manual. |
| Submission protection | PASS | Reload is blocked while a form or dialog is `aria-busy`; Add purchase, edit, payment and confirm surfaces set it. |
| Unsaved-form handling | PASS with wording correction | The banner warns that reload discards changes and only an explicit Reload tap reloads. It is a single explicit action, not a second confirmation dialog; the checklist wording was corrected. Nothing reloads on its own. |
| Offline fallback | PASS (code + Phase 9 browser) | Navigation and RSC responses are network-only; offline returns the precached `/offline` document, then a self-contained inline fallback. |
| Cache exclusions | PASS | No HTML, RSC payload, Supabase/auth response, non-GET request or cross-origin request enters Cache Storage. |
| Cache cleanup | PASS (code + Phase 9 browser) | Cache name is `gt-<build id>`; `activate` deletes every older `gt-*` cache. |
| Next navigation / session cache | PASS | Router `staleTimes` (30 s dynamic) and the in-memory session cache are cleared on sign-out, identity change, allowlist denial and session loss; mutations invalidate financial groups and call `revalidatePath`. |
| Manifest | PASS (Phase 9 browser) | Parses with zero errors and zero installability errors; standalone, portrait, no version field, 192/512 + maskable + Apple icons, two shortcuts. |
| Service-worker headers | PASS | `/sw.js` and `/manifest.webmanifest` are `public, max-age=0` locally and `must-revalidate` on Vercel. |

Real install, home-screen identity, standalone status bar, long-press
shortcuts, iOS/Safari and an update installed over an existing app remain
**UNVERIFIED** until the owner runs the device checks.

---

## 6. Version — applied

**`4.0.0` approved and applied** with
`npm version 4.0.0 --no-git-tag-version`. `package.json` and
`package-lock.json` both report `4.0.0`; no git tag was created.

Rationale: this release replaces the visual system, adds a native motion
language and an installed-app lifecycle, and changes the rendering/caching
architecture (server-rendered list routes, paginated ledger, session cache).
The unreleased `3.1.0` number belonged to the abandoned modernization line and
is not a useful base for this scope. `4.0.0` communicates a new product
surface rather than a patch.

`package.json` remains the only release version. Settings reads it through
`NEXT_PUBLIC_APP_VERSION`; the manifest and service worker carry no release
version (the worker is keyed by build id).

---

## 7. Final gate (executed)

| Check | Result |
|---|---|
| `npx next typegen` | PASS |
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS — no warnings |
| `npm test` | PASS — 269 tests in 22 files |
| `npm run build` | PASS — optimized build, 17 routes generated |
| Canonical version | PASS — `package.json` and lock both `4.0.0`; Settings derives from `NEXT_PUBLIC_APP_VERSION`; manifest and SW carry no release version |
| `npm audit --omit=dev` | PASS — 0 vulnerabilities |
| `npm audit` | PASS — 0 vulnerabilities |
| Dock/spring/PWA/version subset | PASS — 59 tests in 5 files |
| `impeccable detect` (source + public pages) | PASS — 0 anti-patterns |
| Graphify rebuild | PASS — single current graph, no dated copies |

Build route table: `/`, `/auth/callback`, `/auth/session`, `/auth/signout`,
`/ledger`, `/payments`, `/purchases`, `/purchases/[purchaseId]`,
`/purchases/new`, `/reports`, `/settings`, `/stores` are dynamic;
`/_not-found`, `/blocked`, `/login`, `/offline`, `/version` are static.
`/version` returns `{"buildId":"bddb9c1868ef"}` with `Cache-Control: no-store`.

No warning was suppressed.

---

## 8. Release classification

### Blockers

1. **Owner acceptance of the authenticated and real-device checklist** in
   `PRERELEASE-CHECKLIST.md` sections A–G. The code and local gates pass, but
   authenticated rendering, real PWA install/update, iOS/Safari, two-account
   RLS and deployed edge behaviour were not executed here.
2. **Push / merge / deploy** — not performed; awaiting explicit approval.

### Non-blocking

- Two Impeccable advisories are intentional motion choices; one is a minor
  `/blocked` line-break straggler.
- The bundle grew by about 0.1 MB for the added motion, skeleton and PWA code.
- Pre-existing unused service helpers were left untouched to keep this a
  verification release.
- The payments search client fix is latent (no current screen calls that
  branch); the purchases edit fix is live and covered by a test.

### Unverified

- Authenticated page rendering and every signed-in flow.
- Deployed production performance, Vercel CDN headers and edge cache.
- Real Android/iOS install, shortcuts, standalone status bar, keyboard-open
  sheets and update-over-install.
- Two-account RLS isolation.
- Production allowlist env configuration (must be non-empty in production;
  both lists unset disables the gate by design).

---

## 9. Release procedure (for owner execution)

Nothing below has been executed.

### Merge

Version `4.0.0` is already committed on the release branch. Nothing below has
been executed.

```bash
cd /Users/faizan/Projects/grocery-tracker

# 1. Push the release branch
git push origin feat/nav-motion

# 2. Merge to main (linear history, fast-forward — no merge commit)
git checkout main
git pull --ff-only origin main
git merge --ff-only feat/nav-motion
git push origin main
```

If the owner prefers a pull request, open one from `feat/nav-motion` to `main`,
wait for CI (lint, typegen, typecheck, test, build) and merge. A fast-forward
merge creates no merge commit; a merge-commit strategy would.

### Vercel deployment

1. Confirm the Vercel project tracks `main` and the production branch is
   `main`.
2. Confirm the production environment has `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and at least one of
   `ALLOWED_USER_IDS` / `ALLOWED_USER_EMAILS`. If both allowlists are empty,
   the private-app gate is disabled by design.
3. Let Vercel build the resulting `main` commit. Do not override the build id;
   it is derived from `VERCEL_DEPLOYMENT_ID` or the commit SHA.
4. After the deployment is Ready, open `/version` and confirm it returns the
   new build id with `Cache-Control: no-store`.

### Post-deploy smoke checklist

- [ ] `/login` loads; Google sign-in returns to the intended page.
- [ ] Home shows the outstanding balance first and the range switch updates
      spent/paid/trips.
- [ ] Purchases list, search, range, pagination and detail load.
- [ ] Add purchase (paid, partial, credit) saves and the totals update.
- [ ] Edit a purchase's store/date/notes — this is the fixed path.
- [ ] Record and delete a payment; paid and remaining update.
- [ ] Ledger lists open trips, selection totals match, and settling clears.
- [ ] Stores and Reports match the same financial totals.
- [ ] Sign out lands on `/login`; Back does not reveal protected content.
- [ ] `/version` returns the deployed build id; `/sw.js` and the manifest are
      `must-revalidate`.
- [ ] DevTools → Application reports no manifest errors and one `gt-<build id>`
      cache.
- [ ] Install or open the installed app; confirm the update banner appears on
      the next deployment and never reloads on its own.
- [ ] Offline launch shows `/offline`; no financial figure is presented.
- [ ] Record the deployment URL, build id, browser, device and date in the
      checklist.

### Rollback

1. In Vercel → Deployments, promote the previous production deployment
   (Instant Rollback). This restores the previous build id, so clients detect
   it as an update and cache the previous static assets.
2. If the rollback must happen in Git, do not rewrite or force-push `main`.
   The merge is a fast-forward, so there is **no merge commit to revert**.
   Instead revert the release range with normal revert commits and push:
   `git revert --no-commit <base-before-release>..<release-commit>` then
   `git commit -m "revert: roll back v4.0.0"` and `git push origin main`.
   Vercel redeploys the resulting commit.
3. Do not delete Supabase data, run a down-migration or edit production rows
   as part of a rollback. This release adds no migration.
4. After rollback, confirm `/version` returns the previous build id and the
   installed app offers the update banner on next resume.
