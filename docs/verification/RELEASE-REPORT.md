# v3.1.0 Release Gate — Verification Report

Date: 2026-12-02
Branch: `chore/modernize-3.1`
Base: `main` @ `3a978ce` (v3.0.0)
Status: **release candidate — awaiting owner review. No push, no deployment, no Vercel setting change.**

Legend: **PASS** = actually executed and observed. **UNVERIFIED** = requires a signed-in browser, real device, or deployment; not claimed as passing.

## 1. Commits

| Phase | Commit | Summary |
|---|---|---|
| 0 | `c0fa223` | Baselines: verification docs + synthetic financial invariants |
| 1 | `63fc77a` | Service worker stops caching navigation HTML |
| 2 | `6b9c870` | Node 24.x across `.nvmrc`, CI, engines |
| 3 | `95c652f` | Production dependency patch + verified sign-out |
| 3b | `fb0ac6b` | Vitest 4.1.12 (dev-only) |
| 4 | `a959d3e` | `middleware.ts` → `proxy.ts` |
| 5 | `69976fe` | Skip duplicate initial fetch |
| 6a | `96f019a` | Server client for list reads |
| 6b | `66cc861` | Server-render four list screens |
| 6c | `606e707` | Record SSR safety verification |
| 7 | `804ce4b` | Route metadata + typed routes |
| 8 | `b2c7b18` | PWA shortcuts |
| 9 | *(this commit)* | Docs, version 3.1.0, final gate |

## 2. Final gate (Node 24.16.0)

| Check | Result |
|---|---|
| `npm run lint` | PASS |
| `npx next typegen` | PASS |
| `npx tsc --noEmit` | PASS |
| `npm test` | PASS — 88 tests in 7 files |
| `npm run build` | PASS — no middleware deprecation warning |
| `npm audit --omit=dev` | PASS — 0 vulnerabilities |
| `npm audit` | PASS — 0 vulnerabilities |

## 3. Phase acceptance

| Phase | Criterion | Status |
|---|---|---|
| 1 | No navigation HTML cached; old cache purged; offline `/offline`; PWA upgrades | Code **PASS**; runtime **UNVERIFIED** |
| 2 | Full gate on Node 24; CI/engines agree; Vercel setting | **PASS** (gate); Vercel **UNVERIFIED** (owner dashboard) |
| 3 | Production audit 0 critical/high; sign-out clears local session | Audit **PASS**; sign-out logic **PASS** (code); browser **UNVERIFIED** |
| 3b | 88 tests pass; no production dep change | **PASS** |
| 4 | No proxy warning; auth matrix identical | **PASS** (307 matrix, public routes) |
| 5 | Initial dashboard/reports request count = 1 | Code **PASS**; measured count **UNVERIFIED** |
| 6 | Four routes dynamic; no-store headers; no data in SW cache; JS-disabled data | Dynamic + headers **PASS**; JS-disabled **UNVERIFIED** |
| 7 | Correct titles; typed routes ≤10 changes | Titles **PASS**; typed routes **PASS** (0 casts) |
| 8 | Manifest valid; shortcuts; install unchanged | **PASS** (manifest); device long-press **UNVERIFIED** |
| 9 | Docs match code; no deploy | **PASS** (no deploy) |

## 4. Security evidence

- Production advisory chain closed by `npm update` within existing ranges: next 16.4.6, nested postcss 8.5.34, sharp 0.35.6, nanoid 3.3.20, source-map-js 1.3.0. No `--force`, no major jumps.
- Dev advisories closed by vitest 4.1.12. Full tree audit now 0.
- Sign-out: global → local fallback → `getSession()` verification. State clears and navigation happens only when the local session is confirmed gone. A failed local sign-out shows a retry message. Remote revocation is reported separately.
- Service worker no longer stores navigation responses. Only `/offline` and static assets are cached; Supabase requests still bypass the SW.
- All six data routes emit `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` (measured in an isolated throwaway copy; repository auth untouched).
- No-cookie app requests: `307 → /login`, empty body.
- Anon REST reads return `[]`; `get_ledger_summary` returns `401`. RLS/RPC code untouched.

## 5. Financial invariance

- `src/services/financial-invariants.test.ts` locks totals, balances, statuses, store aggregates, overpayment clamping: PASS (5 tests).
- No changes to `utils/money.ts`, `services/supabase/mappers.ts`, SQL, RPCs or schema.
- Live UI values vs golden record: **UNVERIFIED** (requires owner session). Template in `FINANCIAL-GOLDEN.md` §4.

## 6. Blocking owner verification before production release

1. Signed-in browser: dashboard/reports initial Supabase request count = 1.
2. JS disabled: rows/totals present on `/purchases`, `/ledger`, `/stores`, `/payments`.
3. Sign out → Back on Chrome, Safari iOS and installed PWA; network-blocked sign-out; two-tab sign-out.
4. Cache Storage after a production visit: no HTML, no Supabase responses, old `gt-v3.0.0` cache deleted.
5. PWA upgrade from v3.0.0, install, offline navigation, long-press shortcuts (real Android/iOS).
6. Live financial capture vs golden record.
7. Vercel project Node.js version set to 24.x (owner, manual).

## 7. Known limitations

- The app is single-user gated and there is no second test account or service-role key. A true two-account isolation test was not possible and is marked UNVERIFIED; the allowlist was not modified.
- Authenticated performance was not measured; no percentage improvement is claimed.
- Pre-existing dirty files (`.gitignore`, `next-env.d.ts`, `supabase/.temp/cli-latest`) and untracked `AGENTS.md` were excluded from phase commits.
