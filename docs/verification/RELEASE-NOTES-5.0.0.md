# Release notes — v5.0.0

Status: **approved locally, committed on `feature/velto-home`; not pushed,
merged or deployed.**

## Highlights

- Extends the owner-approved Velto visual language across Purchases, purchase
  detail and entry, Credit Ledger, Payments, Stores, Reports, Settings,
  sign-in, blocked and offline screens, shared overlays, and route states.
- Preserves the approved Home and elastic optical-refraction dock, with the
  existing frost and accessibility fallbacks.
- Refines responsive composition, financial hierarchy, shared surfaces and
  route-matched loading, empty and error states in both themes.

## Functional and data scope

This release contains presentation changes only. Authentication/session
handling, protected routes, financial calculations and services, database
operations, caching, accessibility contracts, and PWA lifecycle code remain
unchanged. No dependency or database migration was added.

## Verification

The approved redesign was rendered in simulated Chromium across mobile and
desktop viewports, both themes, and representative financial states. The
consolidated verification recorded 269 passing tests, lint and TypeScript
checks, plus a successful optimized Webpack production build. These results
were reused for release preparation; see the task's visual review and the
verification artifacts available in the local workspace.

The repository's existing Vercel setup is Next.js auto-detection with no
custom `buildCommand`; `npm run build` therefore uses Next.js's default
Turbopack builder. On this macOS execution host, that command fails while
Next/Turbopack evaluates the CSS loader because the sandbox denies a worker's
local port bind (`Operation not permitted`, OS error 1). The failure was also
observed outside the sandbox in the prior verification, so it is an execution
host restriction, not a source/configuration failure introduced by v5.0.0.
The same application compiles with `npm run build -- --webpack`. The hosted
Vercel Turbopack build remains unverified until a production builder can run;
no Vercel build or deployment was requested here.

Vercel documents that it selects a Next.js project's `build` script and that a
valid `engines.node` declaration overrides its project Node.js selection. This
repository pins `24.x`. See [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build)
and [Node.js version selection](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

## Outstanding before production release

- Run the default Turbopack build in Vercel and confirm its build log reports
  Node.js 24.x. The hosted build was not run as part of this local task.
- Complete the physical iOS Safari/iPhone and Android Chrome/PWA checks for
  optical material fallback, safe areas, dock gestures, accessibility
  preferences, forms and real financial states. Browser captures are not
  physical-device verification.
- Complete the existing authenticated, RLS, post-deploy and rollback checks in
  `PRERELEASE-CHECKLIST.md` and `PHASE10-FINAL-VERIFICATION.md` before release.

## Version

`package.json` is the canonical release version. `package-lock.json` is
synchronized with `npm version 5.0.0 --no-git-tag-version`. The manifest and
service worker continue to use build identity rather than a duplicated release
version.
