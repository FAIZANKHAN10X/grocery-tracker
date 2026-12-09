# Release notes — v4.0.0

Status: **approved and committed locally. Not pushed, merged or deployed.**
Base: `main` @ `3a978ce` (v3.0.0)  
Branch: `feat/nav-motion`

No database migration is required. No production financial data was read,
written or migrated during verification.

## Highlights

### System Ledger

- A new visual system across Home, Purchases, Purchase detail, Add/Edit
  purchase, Ledger, Payments, Stores, Reports and Settings.
- Outstanding balance leads the Home screen; the compact frosted toolbar
  appears only at the scroll edge.
- One component language: money display, grouped lists, segmented controls,
  overlays, screen headers and skeletons.

### Native feel

- Elastic bottom dock with a spring-driven two-edge indicator, scroll
  minimisation, re-tap-to-top and a hidden-route snap.
- Press feedback, segmented-control thumb, sheet entrances and ledger
  selection motion, with reduced-motion guards.
- Page-specific skeletons and a shared shell keep navigation stable.

### Faster repeat navigation

- Server-rendered list routes.
- Ledger and list pagination that reaches every row past the PostgREST cap.
- Session-scoped data cache with stale-while-refresh, request dedupe, search
  debounce and race protection.
- Mutations invalidate financial data immediately; sign-out and session loss
  clear everything in memory.

### Installed app

- Per-commit service-worker cache, separate from the release version.
- Public `no-store` `/version` build identity.
- Explicit update banner: a new worker waits, the user chooses Reload, and an
  in-flight save cannot be interrupted.
- Offline page and inline fallback; no financial data, HTML or mutation is
  cached.
- Manifest validation, shortcuts, maskable icons and pre-paint theme colours.

### Security and integrity

- Node 24 across `.nvmrc`, `engines` and CI.
- Production dependency advisories closed; `npm audit` reports 0.
- Sign-out verifies the local session is gone before navigating.
- Server-side auth for every protected page and every server action.
- Money math remains in transactional Postgres RPCs; the UI never applies
  optimistic balances.

## Fixes

- **Purchase editing could fail with “Purchase not found.”** The update path
  read the purchase through the browser client instead of the injected server
  client, losing the session under RLS. Both reads now use the server client,
  with a regression test.
- **Payments search** had the same missing client on its server-injected
  search branch; fixed.

## Compatibility and limits

- Offline remains a shell only: reads and writes need the network, and nothing
  is queued.
- The three standalone purchase-item helpers and the store mutation services
  remain unused pre-existing API surface.
- Authenticated flows, real-device PWA installation and deployed production
  performance still require the owner's manual checks in
  `PRERELEASE-CHECKLIST.md`.

## Version

`4.0.0` is applied to `package.json` and `package-lock.json` with
`npm version 4.0.0 --no-git-tag-version`. Settings displays it through
`NEXT_PUBLIC_APP_VERSION`; the manifest and service worker carry no release
version.
