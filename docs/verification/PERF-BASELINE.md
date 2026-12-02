# Performance Baseline — v3.0.0

Captured: 2026-12-02  
Commit: `3a978ce` (v3.0.0)  
Node: v24.16.0  
npm: 11.13.0  
Machine: local macOS development machine (not production hardware)

No real financial records are included in this document.

## Gate results (Node 24.16.0)

| Check | Result |
|---|---|
| `npm run lint` | PASS |
| `npx tsc --noEmit` | PASS |
| `npm test` | PASS — 88 tests in 7 files (83 pre-existing + 5 new financial invariants) |
| `npm run build` | PASS |

## Build route table

```
┌ ƒ /
├ ○ /_not-found
├ ƒ /auth/callback
├ ○ /blocked
├ ○ /ledger
├ ○ /login
├ ○ /offline
├ ○ /payments
├ ○ /purchases
├ ƒ /purchases/[purchaseId]
├ ○ /purchases/new
├ ƒ /reports
├ ○ /settings
└ ○ /stores

ƒ Proxy (Middleware)
```

Dynamic today: `/`, `/reports`, `/purchases/[purchaseId]`, `/auth/callback`.  
The four list routes are static client shells today; Phase 6 must make them dynamic.

## Bundle size

- `.next/static` total: **1.2 MB**
- Largest JS chunks (built filenames are content hashes):
  - 248 KB
  - 224 KB
  - 112 KB
  - 108 KB
  - 56 KB
  - 56 KB
  - 44 KB
  - 32 KB

## Public route TTFB (localhost, no network throttling)

`npm run build && npm start`, three sequential requests per route.

| Route | Run 1 | Run 2 | Run 3 | Median | Bytes | Status |
|---|---:|---:|---:|---:|---:|---|
| `/login` | 151.748 ms | 7.296 ms | 5.311 ms | **7.296 ms** | 11,010 | PASS |
| `/offline` | 9.109 ms | 4.672 ms | 4.579 ms | **4.672 ms** | 12,114 | PASS |

Run 1 includes process warm-up. These are localhost numbers, not Fast 4G, and are not comparable to Vercel production.

`/login` response header observed: `Cache-Control: s-maxage=31536000` (static, data-free).  
`/offline` response header observed: `Cache-Control: s-maxage=31536000` (static, data-free).  
`/sw.js` and `/manifest.webmanifest` observed: `Cache-Control: public, max-age=0`.

## Authenticated routes — UNVERIFIED

The following require a signed-in browser session. The repository has no service-role key and no test user, so they were not measured:

- `/`, `/purchases`, `/ledger`, `/stores`, `/payments`, `/reports`
- LCP, TBT/INP, CLS, JS transferred, Supabase request count, time-to-first-data-row
- Desktop Chrome 1440×900, Pixel 7 emulation, iPhone 14 Pro emulation, 320px stress
- Fast 4G + 4× CPU throttle runs

Status: **UNVERIFIED**. Do not treat as PASS and do not promise percentage improvements.

## Phase 6 route table (after SSR)

`/`, `/reports`, `/purchases`, `/ledger`, `/stores`, `/payments` and
`/purchases/[purchaseId]` are now dynamic (`ƒ`); `/login`, `/offline`,
`/blocked`, `/settings` and `/purchases/new` remain static (`○`).

Measured on the built app in an isolated throwaway copy with auth bypassed
only there: all six data routes return
`Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`.
The unauthenticated shell was ~16.9 KB (no data, since the fake Supabase
URL fails). This is not a performance measurement.

## Re-measurement points

- After Phase 5 (single initial fetch): authenticated request count and LCP.
- After Phase 6 (SSR lists): authenticated TTFB/LCP/JS for the four converted routes.
- Phase 9: final comparison.

All authenticated performance values remain **UNVERIFIED** until the owner
captures them in a signed-in browser.

## v3.1.0 final

Final gate (2026-12-02, Node 24.16.0): lint, typegen, tsc, 88 tests and build
pass. Route table: `/`, `/reports`, `/purchases`, `/ledger`, `/stores`,
`/payments`, `/purchases/[purchaseId]` and `/auth/callback` dynamic; `/login`,
`/offline`, `/blocked`, `/settings`, `/purchases/new` static. No authenticated
performance numbers were captured; none are claimed.

Any performance claim in the final report must cite measured numbers from this file or its later revisions.
