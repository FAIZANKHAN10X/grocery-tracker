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

## C. Phase 3 — query and financial equivalence

- [ ] **Ledger totals match the previous build.** For an account with open
      trips, compare total owing, open count and per-row balances before and
      after Phase 3. They must be identical.
- [ ] **Ledger every row is reachable.** Seed or use an account with more than
      200 open trips. Previous/Next reaches every page, the page label matches
      `x–y of N`, and no permanent 200-row cap exists.
- [ ] **Ledger page selection.** In selection mode, “Select this page” selects
      only the visible page, the header reports both selected count and
      on-page count, and selections survive paging.
- [ ] **Ledger select-all.** “Select all N open” selects exactly the dataset
      open count, the confirmation total equals total owing, and settlement
      clears the whole selected set.
- [ ] **Response-cap sizes.** Exercise 0, 200, 201, 999, 1000, 1001 and 2500
      open trips. Counts and totals must be exact at every size; no page may
      silently truncate at 1000.
- [ ] **Concurrent balance change.** With the ledger open in two tabs, settle a
      selected trip in one tab. The other tab must drop it from selection and
      its total, and settlement must report it as skipped rather than
      double-paying.
- [ ] **Partial, paid and credit semantics.** Confirm a partial trip keeps its
      remaining balance, a fully paid trip is absent from the ledger, and a
      credit trip appears with the full amount.
- [ ] **Home totals and recents.** Dashboard total spent, total paid,
      outstanding total, open count and recent trips match the previous build
      for week, month and all.
- [ ] **Reports totals and ranking.** Report totals, status counts, average
      spend, payment mix and top-store order match the previous build for week,
      month and all.
- [ ] **Purchase detail direct load.** Open a purchase URL directly (hard
      refresh). It renders server-seeded without a purchase → payments
      waterfall, and a missing/foreign id still shows the not-found state.
- [ ] **Store detail totals.** Store header totals and its purchase/payment
      lists match the previous build, including a range filter.
- [ ] **Search counts.** Search purchases and payments; `x of N` and paging
      remain correct, and search results match the previous build.
- [ ] **Search page determinism (after SQL approval).** Apply the corrective
      `id` tie-breaker from `supabase/proposals/phase3-optional.sql` §8.5 in a
      disposable project, seed ties, and confirm no row appears twice or is
      skipped across pages.
- [ ] **Failure behaviour.** Simulate a failed summary RPC or failed open-balance
      read. The screen shows an error/retry rather than zeroed financial
      totals.
- [ ] **RLS on proposed objects (after approval only).** If
      `supabase/proposals/phase3-optional.sql` is applied, confirm the new RPCs
      and views return only the signed-in user’s rows with a second account.
      Confirm the views report `security_invoker = true` and that a view does
      not run with owner privileges.
- [ ] **Query plans (after approval only).** Run `explain (analyze, buffers)`
      on the open-balance, date-window, store-detail and payments paths before
      and after any proposed index; record whether each index is used. Do not
      apply the commented index candidates without this evidence.

## D. Build and regression gate

- [ ] `npx tsc --noEmit` passes.
- [ ] `npm run lint` passes.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.
- [ ] Route table still contains all nine app routes, `/login`, `/blocked`,
      `/offline`, `/auth/session` and `/auth/signout`.
- [ ] No new dependencies were added.
