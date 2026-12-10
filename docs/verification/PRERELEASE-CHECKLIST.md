# Pre-release verification checklist

Status: **outstanding — owner and production checks remain before release.**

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

## D. Phase 4 — client caching and interaction latency

- [ ] **Repeat tab navigation.** Visit `/`, `/purchases`, `/ledger`,
      `/reports`, `/stores` and `/payments`, then return to each within the
      cache window. Previously loaded content appears immediately; no full
      skeleton replaces it.
- [ ] **Background refresh.** Leave a screen longer than its stale window,
      navigate away and back. The old value paints immediately and refreshes
      silently; verify one network request, not a blocking skeleton.
- [ ] **Fresh-cache skip.** Return within the window and confirm the data
      request is not repeated.
- [ ] **Mutation invalidation.** Create, edit and delete a purchase; record
      and delete a payment; settle ledger trips. Dashboard, reports,
      purchases, payments, ledger and stores show the new values on the next
      visit, not a cached balance.
- [ ] **Failed mutation.** Force a failing create/edit/payment. The form shows
      the error, previous totals remain, and nothing is cached as if it
      succeeded.
- [ ] **Failed background refresh.** Block Supabase or go offline and return
      to a cached screen. The last good value stays visible with an error;
      zeroed or blank financial values are never shown.
- [ ] **Search debounce.** Type quickly in purchases, payments and stores. At
      most one request fires after roughly 275 ms of inactivity and the field
      stays responsive.
- [ ] **Search race.** Type “milk”, then quickly replace it with “rice”. Only
      the “rice” results remain; a late “milk” response must not replace them.
- [ ] **Filter and page restore.** On purchases, payments and ledger, choose a
      non-default range and page, switch tabs and return. The filters and page
      number are preserved with the matching rows.
- [ ] **Search restore.** Enter a search, switch tabs and return. The query and
      results are restored without a duplicate request.
- [ ] **Sign-out clears protected data.** After sign-out, Back must not show
      protected content or cached totals; browser storage must contain no
      financial data; a new sign-in starts fresh.
- [ ] **Cross-tab sign-out.** Sign out in one tab. The other tab drops the
      protected UI and cached data, not just the session cookie.
- [ ] **Session loss and block.** Expire or revoke the session, or remove the
      account from the allowlist. The next focus or 60 s check clears the
      screen and navigates to `/login` or `/blocked`; earlier routes are not
      served from the Router Cache afterwards.
- [ ] **Identity change.** Sign out and sign in as a different approved
      account. No data, filters or page numbers from the previous identity
      remain.
- [ ] **Navigation unchanged.** The dock’s elastic motion, active pill,
      re-tap-to-top and `aria-current` behaviour match the pre-Phase 4 build.
- [ ] **No persistence.** After a hard reload, filters and pages reset to
      defaults (memory-only) and no financial cache exists in storage.

## E. Phase 5 — functional correctness and accessibility

- [ ] **Overlays are viewport-fixed.** Open edit purchase, record payment,
      delete confirmation (purchase detail), delete confirmation (ledger) and
      AI Functions (settings). Each sheet/dialog is anchored to the viewport,
      not the page column, on mobile and desktop.
- [ ] **Stacking and safe areas.** Each overlay covers the elastic dock and sits
      below the status bar/notch according to its safe-area padding. The claim
      prompt appears above everything.
- [ ] **Focus in and out.** Opening an overlay moves focus inside it; Tab and
      Shift+Tab stay inside; closing restores focus to the control that opened
      it.
- [ ] **Dismissal rules.** Escape and backdrop close the overlay, except while a
      create/edit/payment/delete request is in flight. The claim prompt only
      closes via Cancel.
- [ ] **Background scroll lock.** With a long purchase detail or ledger page,
      open an overlay and drag/scroll the page behind it. The background does
      not move; it scrolls again after closing.
- [ ] **Touch targets.** Edit/delete purchase, payment delete, add-purchase item
      edit/remove, overlay close buttons, segmented controls, ledger Select,
      Supabase Recheck and blocked-page sign-out are at least 44 × 44 px.
- [ ] **Segmented controls by keyboard.** Focus a filter; Arrow keys and
      Home/End change the selection and keep focus on the active segment; Tab
      enters and leaves the group once.
- [ ] **Loading and error announcements.** With a screen reader, load a route
      and a screen fallback: “Loading…” is announced once. Force a failed load:
      the error is announced.
- [ ] **Mutation feedback.** Submit a purchase/payment/edit/delete. The busy
      label is announced, the overlay cannot be dismissed mid-request, and a
      failure is announced without changing cached totals.
- [ ] **Offline copy is truthful.** Go offline. The banner and `/offline` state
      that changes cannot be saved, with no claim of automatic syncing. An
      attempted mutation fails visibly; nothing is queued.
- [ ] **Integration icons.** Settings → Integrations shows the Supabase brand
      mark plus distinct Authentication, Database and Storage icons in light
      and dark themes.
- [ ] **Purchase edit invalidation.** Edit a purchase’s store/date, then open
      Payments. The payment rows show the new purchase details, not the old
      values.
- [ ] **Payment deletion invalidation.** Delete a payment, leave the purchase,
      then return within 30 s. Paid and remaining totals are already correct.
- [ ] **Reduced motion.** With `prefers-reduced-motion: reduce`, page and sheet
      entrance animations do not run; dialogs still open and close correctly.
- [ ] **Version display.** Settings footer reports the release version from
      `NEXT_PUBLIC_APP_VERSION`, derived only from `package.json`; the manifest
      carries no separate version copy.

## F. Phase 6 — System Ledger visual verification

These checks require the owner’s authenticated browser and real hardware.

- [ ] **Home lead.** At 360 px, 390 px and desktop widths, light and dark, the
      outstanding balance is the first content lead and stays fully readable,
      including the split paise.
- [ ] **Metric strip.** Spent, paid and trips show the selected period’s real
      values; changing Week / This month / All time updates the strip and the
      recent-trip scope without layout shift or clipped amounts.
- [ ] **Signature toolbar.** Scroll Home down until the title leaves: the frosted
      compact bar fades in with the greeting and still-owing amount. Scroll back
      up: it fades out only after the title is visible again. No flicker when
      parked on the threshold.
- [ ] **No duplicated title.** With a screen reader, Home exposes one screen
      title and one readable outstanding amount; the compact bar is not
      announced again.
- [ ] **Needs attention.** Open trips appear with their remaining balance; the
      ledger link reaches the same open set. An account with no open trips hides
      the section.
- [ ] **Recent trips and empty state.** Rows navigate to purchase detail. An
      empty period shows the empty message and Add purchase action, not a
      skeleton.
- [ ] **Frost and fallbacks.** The toolbar is the only blurred surface. Enable
      reduced transparency: it becomes opaque and remains readable. Enable
      increased contrast: text and dividers strengthen.
- [ ] **Reduced motion.** Page entrance and sheet motion are suppressed; the
      dock still snaps; the toolbar still toggles opacity.
- [ ] **Dock unchanged.** Elastic press, scroll minimisation, indicator travel,
      re-tap-to-top and `aria-current` match the pre-Phase 6 build.
- [ ] **Contrast in situ.** `ink-subtle` meta text, amber balances and green
      settled states meet AA in both themes, including inside the frosted bar.
- [ ] **Touch and one-handed reach.** Primary Home actions, group links and dock
      targets are at least 44 × 44 px and reachable with a thumb.
- [ ] **No horizontal overflow.** At 320 px, long store names, long item previews
      and large INR amounts do not create horizontal scroll.
- [ ] **Other screens.** Purchases, Ledger, Reports, Stores, Payments, Settings,
      Add, and purchase detail still load and function with the new tokens and
      without the old top bar.
- [ ] **Real-device performance.** Safari/ProMotion scroll and dock motion feel
      smooth; the frosted toolbar does not introduce scroll jank.

## G. Phase 9 — installed app lifecycle

These checks require a real install where noted; the code-level and
non-authenticated browser checks are recorded in `PHASE9-PWA-LIFECYCLE.md`.

- [ ] **Manifest installability.** In Chrome DevTools → Application →
      Manifest, the manifest has zero errors and an install prompt is offered.
      Name, short name, standalone display, theme/background colours, both
      `any` icons and both `maskable` icons are present.
- [ ] **Home-screen identity.** On Android and iOS, the installed icon is the
      cobalt squircle with the white basket, with no white tile or clipping in
      the maskable crop; the label is “Groceries”. The Apple touch icon is not
      blank or stretched.
- [ ] **Shortcuts.** Long-press the installed Android icon: “Add purchase”
      opens `/purchases/new` and “Ledger” opens `/ledger` after signing in.
- [ ] **Standalone launch, light and dark.** Launch from the home screen with
      the system in light, then dark. The status bar matches the canvas from
      the first frame; no white flash, splash animation or artificial loading
      delay. In-app theme preference still wins over the system.
- [ ] **Safe areas and viewport.** On a notched iPhone and a gesture-navigation
      Android, the toolbar, sheets, dock and offline page clear the status bar
      and home indicator. Rotating or resizing does not clip content.
- [ ] **Update prompt.** Deploy a new commit while the installed app is open.
      Re-open or resume the app: one quiet “A new version is ready” banner
      appears with a 44px Reload action. It does not reload on its own and does
      not repeat or loop.
- [ ] **Update while saving.** Start a purchase or payment, leave it in flight,
      and confirm the banner cannot be actioned until the form/dialog is no
      longer busy; an update never interrupts a save.
- [ ] **Unsaved form protection.** With text in Add purchase or an edit sheet,
      tap Reload in the update banner. The banner warns that unsaved changes
      are discarded and the tap is the explicit action; nothing reloads on its
      own. (There is no second confirmation dialog.)
- [ ] **Old cache cleanup.** After the update reloads, Application → Cache
      Storage shows only the new `gt-<build id>` cache. No old `gt-*` cache and
      no navigation HTML remain.
- [ ] **Offline truthfulness.** Turn on airplane mode and open the installed
      app. The offline page and banner appear, both say nothing is stored or
      queued, and no cached purchase/balance/payment figure is presented.
      Attempt a mutation: it fails visibly; nothing is queued.
- [ ] **Offline recovery.** Reconnect. The banner disappears; navigating loads
      live data. No automatic request storm or stale screen is shown as fresh.
- [ ] **Resume after backgrounding.** Background the app for over a minute,
      then resume. Session revalidation runs once; an expired session goes to
      `/login`, a revoked account to `/blocked`, and no protected content or
      in-memory cache survives.
- [ ] **Sign-out and return.** Sign out, then relaunch the installed app. It
      opens at `/login` with no protected shell, dock or cached financial data.
- [ ] **Keyboard and overscroll.** On iOS, open a sheet and focus a field with
      the keyboard open: the sheet stays usable and the background does not
      scroll. Confirm pull-to-refresh does not fire inside the installed app.
- [ ] **Reduced preferences.** With reduced motion, reduced transparency and
      increased contrast enabled, launch and update the app: motion is absent,
      the frosted surface stays opaque/readable, and no lifecycle UI relies on
      animation.
- [ ] **No new network chatter.** With DevTools idle, confirm no periodic
      update polling or background Supabase requests; checks happen only on
      resume/focus/online/pageshow.

## H. Build and regression gate

- [ ] `npx tsc --noEmit` passes.
- [ ] `npm run lint` passes.
- [ ] `npm test` passes, including the manifest/service-worker contracts in
      `src/lib/pwa.test.ts`.
- [ ] **v5.0.0 hosted build.** The default Turbopack build is blocked on this
      execution host by a denied local worker port bind. The v5.0.0 Webpack
      build succeeds; confirm the default `npm run build` in Vercel. See
      `RELEASE-NOTES-5.0.0.md`.
- [ ] Route table still contains all nine app routes, `/login`, `/blocked`,
      `/offline`, `/version`, `/auth/session` and `/auth/signout`.
- [ ] No new dependencies were added.

## I. Phase 10 — final release gate

Automated checks were executed on 2026-12-09 at `bddb9c1` and are recorded in
`PHASE10-FINAL-VERIFICATION.md`. Owner-executed items remain unchecked.

- [x] `npx next typegen` passes.
- [x] `npx tsc --noEmit` passes.
- [x] `npm run lint` passes with no warnings.
- [x] `npm test` passes — 269 tests in 22 files.
- [x] `npm run build` passes; route table and `/version` build id verified.
- [x] `npm audit` and `npm audit --omit=dev` report 0 vulnerabilities.
- [x] Impeccable `detect` reports 0 anti-patterns on source and public pages.
- [x] Repository audit finds no tracked secrets, temp files or debugging
      leftovers; generated files stay ignored.
- [x] Purchase-edit server-client defect fixed, with a regression test.
- [x] Version bump to `4.0.0` applied with `npm version --no-git-tag-version`;
      Settings derives it from `package.json`, and no other release version is
      duplicated.
- [ ] Approve the merge, deployment and rollback plan.
- [ ] Run the post-deploy smoke checklist in
      `PHASE10-FINAL-VERIFICATION.md` §9.

## J. v5.0.0 Velto redesign device checks

The redesign was visually reviewed in simulated Chromium at mobile and desktop
sizes, in light and dark themes. That does not verify physical-device rendering
or installed-app behavior. Before release, record device model, OS, browser,
build SHA and date for these checks:

- [ ] **iOS Safari and installed PWA.** Check the approved Home, all redesigned
      routes, dock refraction/frost fallback, safe areas, dialogs and forms on a
      physical iPhone. Verify scroll minimisation/restoration, rapid tab
      switching, VoiceOver labels and reduced-motion/transparency preferences.
- [ ] **Android Chrome and installed PWA.** Check the same surfaces on a
      physical Android device, including dock fallback, long INR amounts,
      keyboard/sheet behavior, TalkBack and reduced preferences.
- [ ] **Cross-device contrast and layout.** Check a small phone and a tablet or
      desktop browser with real account data, including long names and amounts,
      loading, empty, error, partial-payment and outstanding states.
- [ ] **Vercel production build.** Confirm the existing Next.js production
      command (`npm run build`, default Turbopack) completes in the hosted
      builder and its build log reports Node.js 24.x from `package.json`'s
      `engines` declaration.
