# Pre-release verification checklist

Status: **outstanding — must be completed before release.**

These checks require an authenticated browser session and, for the RLS check,
a second account. They could not be executed under the Phase 0–2 constraints
(no Google sign-in attempts, no isolated browser profiles, no screenshots or
video). They are recorded here so they cannot be lost before release.

Mark each item pass/fail and record the build SHA, browser, device and date.

## A. Phase 1 — authentication and bootstrap

- [ ] **Authenticated SSR paints content.** Load `/` while signed in. The
      first paint shows the page (or its Phase 2 skeleton), never a persistent
      “Checking session…” screen.
- [ ] **No client-side session gate regression.** Navigate directly to
      `/ledger`, `/payments`, `/stores`, `/reports`, `/settings`,
      `/purchases` and `/purchases/new`. Each renders without an intermediate
      full-page auth gate.
- [ ] **Token refresh.** Leave the app open until the access token is close to
      expiry, then navigate. The session refreshes and protected data still
      loads.
- [ ] **Revoked / blocked account recheck.** Block or revoke the signed-in
      account, return focus to the tab and navigate. The app rechecks and
      routes to `/blocked` (or `/login`), and protected data stops rendering.
- [ ] **Expired cookie fails closed.** With an expired or malformed session
      cookie, request a protected route. It redirects to `/login`; the stale
      cookie is cleared.
- [ ] **Sign-out clears the session.** Use Settings → Sign out. The cookie is
      cleared, the app lands on `/login`, and Back does not reveal protected
      content.
- [ ] **Post-sign-out action denial.** After sign-out, invoke a protected
      server action (for example via a stale tab or a crafted request). It is
      denied by the action allowlist guard.
- [ ] **`/auth/session` status correctness.** While signed in, `/auth/session`
      returns only the enum status and no user identifiers. While signed out it
      reports signed out.
- [ ] **No duplicate auth calls.** On a cold authenticated document load,
      confirm the expected server validation count from
      `PERF-PHASE1.md` (proxy + RSC; no client bootstrap validation).
- [ ] **Cross-origin sign-out is rejected.** A sign-out request with a foreign
      `Origin` returns `403`.
- [ ] **Live RLS isolation.** With two accounts, confirm account A cannot read
      or mutate account B’s purchases, payments, stores or ledger rows. This
      was previously verified statically only.

## B. Phase 2 — loading and rendering

- [ ] **Per-route skeleton shape.** Throttle the network and load each route.
      The skeleton matches that route’s header, controls and content shape:
      `/`, `/purchases`, `/purchases/new`, `/purchases/[id]`, `/ledger`,
      `/payments`, `/stores`, `/reports`, `/settings`.
- [ ] **No full-page dashboard skeleton.** No route shows the old
      hero + stats + list + card composition unless it is the home route.
- [ ] **No double flash.** On `/purchases/[id]`, `/purchases/new` and
      `/settings`, the route skeleton hands over to the in-page skeleton
      without a visible reset or second flash.
- [ ] **Background refresh keeps content.** Change a filter or reload a list.
      Existing rows stay visible and dim; they are not replaced by a skeleton.
- [ ] **Empty state.** A filtered empty result shows the empty message, not a
      skeleton. A genuinely empty account shows the empty state.
- [ ] **Error state.** A failed request shows the error message and a working
      retry; a retry that succeeds restores content.
- [ ] **Fast content is not delayed.** On a warm, prefetched navigation the
      page appears without an artificial skeleton delay.
- [ ] **Rapid navigation.** Tap quickly between dock tabs. The dock indicator
      stays continuous, the shell never unmounts, and no stale skeleton
      remains after the destination renders.
- [ ] **Layout stability.** Compare skeleton and loaded content at 360 px,
      390 px and a desktop width. No horizontal scroll and no major vertical
      jump when content replaces the skeleton.
- [ ] **Reduced motion.** With `prefers-reduced-motion: reduce`, skeleton
      blocks are static and navigation motion remains the approved reduced
      variant.
- [ ] **Hydration.** The console shows no hydration mismatch warnings on any
      route, including after a hard refresh and after client navigation.

## C. Build and regression gate

- [ ] `npx tsc --noEmit` passes.
- [ ] `npm run lint` passes.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.
- [ ] Route table still contains all nine app routes, `/login`, `/blocked`,
      `/offline`, `/auth/session` and `/auth/signout`.
- [ ] No new dependencies were added.
