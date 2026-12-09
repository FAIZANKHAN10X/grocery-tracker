# Phase 5 — Functional correctness and accessibility

Status: **implemented locally, awaiting approval. Not committed.**

Branch: `feat/nav-motion`
Base: `608aeec docs: record phase 4 caching verification`

No dependencies, SQL, migrations, RPC or schema changes. No visual redesign and
no change to the elastic bottom-navigation motion.

## 1. Scope

Phase 5 closes confirmed functional and accessibility defects only:

- overlays mis-positioned by the page entrance animation;
- modal focus, dismissal, scroll-lock and stacking behaviour;
- practical 44 px touch targets and icon-only names;
- keyboard operation of segmented controls;
- accessible loading, error and mutation feedback;
- offline copy that no longer implies an automatic sync queue;
- repeated generic icons on the Integrations section;
- two Router Cache invalidation gaps found while auditing Phase 4;
- validation of `hasUnownedData` and the duplicated version declarations.

Out of scope: visual redesign, new dependencies, offline mutation queues,
localStorage/IndexedDB, database changes, release version bump.

## 2. Confirmed issues and fixes

### 2.1 Fixed overlays were positioned by the page animation

`Page` wraps every screen in `animate-page`. The animation used
`animation-fill-mode: both`, so `transform: translateY(0)` stayed applied after
the entrance finished. A transformed ancestor becomes the containing block for
`position: fixed` descendants, so `EditPurchaseSheet`, `RecordPaymentSheet`,
`ConfirmDialog` and `AIFunctionsPanel` were positioned against the page column
instead of the viewport.

Fixes:

- New `src/components/ui/Overlay.tsx` renders overlays through
  `createPortal(..., document.body)`, so page transforms can never capture
  them. It also owns backdrop/Escape dismissal, focus trap and restoration,
  `aria-modal`/role/labelling, and a reference-counted background scroll lock.
- `animate-page` now uses `backwards` instead of `both`, so no transform is
  left behind once the entrance completes.
- All five overlays (`EditPurchaseSheet`, `RecordPaymentSheet`,
  `ConfirmDialog`, `ClaimUnownedDataDialog`, `AIFunctionsPanel`) use `Overlay`.
  Their existing panel markup, copy and visual classes are preserved.

Overlays use `z-50` and the claim prompt `z-[60]`, above the floating dock
(`z-40`) and top bar (`z-30`), so they never sit behind the elastic navigation.

### 2.2 Modal accessibility

Before this phase the overlays handled Escape ad hoc, moved no focus, did not
trap Tab and did not lock background scrolling. `Overlay` now:

- focuses the first focusable element in the panel on open and restores focus
  to the trigger on close;
- cycles Tab and Shift+Tab inside the panel;
- closes on Escape and backdrop click only when `dismissible` is true, which
  the financial sheets and confirmations disable while a mutation is in flight;
- sets `role`, `aria-modal`, `aria-labelledby` and an accessible backdrop name;
- prevents the page behind the overlay from scrolling, with reference counting
  for nested overlays.

`ClaimUnownedDataDialog` remains non-dismissible by Escape/backdrop (only its
Cancel button closes it), matching its existing consent behaviour.

### 2.3 Touch targets

Icon-only and small chip controls raised to at least 44 × 44 CSS px where the
layout allows:

- purchase detail edit/delete actions and payment delete;
- add-purchase item edit/remove actions;
- sheet and AI-panel close buttons;
- segmented-control segments (`min-h-11`), with matching skeleton heights;
- credit-ledger “Select”, Supabase “Recheck”, and the blocked-page sign-out
  action.

Text buttons that already span a row or the full width remain unchanged. The
inline footer attribution link is intentionally left inline; it is a low-risk
secondary link, not a primary touch action.

### 2.4 Segmented control keyboard support

`SegmentedControl` now follows the WAI-ARIA radio-group pattern:

- Arrow Right/Down and Left/Up move selection and focus;
- Home/End jump to the first/last option;
- a roving tab stop (`tabIndex=0` only on the selected option);
- 44 px minimum height.

Added `src/components/ui/SegmentedControl.test.tsx` for the group/radio
semantics, checked state, roving tab stop and touch height.

### 2.5 Accessible status feedback

- Route and data skeletons now announce “Loading…” through a `role="status"`,
  `aria-live="polite"`, `aria-busy` wrapper. Page-specific fallbacks keep their
  shape but no longer render the generic spinner.
- `ErrorState` has `role="alert"`, so an error replacing content is announced.
- Existing mutation feedback was already in place (`Saving…`/`Working…`
  labels and `role="alert"` error messages); no change was needed.

Reduced-motion behaviour is unchanged: `animate-page`, `animate-pop` and
`animate-slide-up` are still disabled under `prefers-reduced-motion`.

### 2.6 Offline copy

The app has no offline mutation queue. The banner and `/offline` page no longer
say data is “syncing”. They now state that new changes cannot be saved until
the device reconnects, that live financial data needs a network connection, and
that the already-loaded app shell still works.

### 2.7 Integration icons

The Integrations section repeated the same `Database` Lucide icon for Supabase,
Authentication, Database and Storage. It now uses:

- the official Supabase brand mark (`src/components/icons/SupabaseIcon.tsx`,
  Simple Icons path) for the Supabase row;
- `ShieldCheck` for Authentication;
- `Database` for Database (meaningful here);
- `HardDrive` for Storage.

No icon library was added.

## 3. Phase 4 follow-up — cache invalidation

Both layers were re-checked: the in-memory session cache and the server-rendered
Router Cache.

- All financial mutations call `invalidateFinancialCaches()` on the client and
  `revalidatePath` in their server action.
- **Gap fixed:** `updatePurchaseAction` revalidated `/purchases`, the detail,
  `/`, `/ledger`, `/reports` and `/stores`, but not `/payments`. The payments
  list renders the purchase’s store and date, so an edit could be served stale
  from the Router Cache. `/payments` is now invalidated.
- **Gap fixed:** deleting a payment recalculates that purchase’s paid/remaining
  totals, but the action only received the payment id. `deletePaymentAction`
  now accepts the known purchase id from the detail screen and revalidates
  `/purchases/{id}`. No extra query or schema change was introduced.
- Session loss, allowlist block and sign-out clear the in-memory cache and use a
  full navigation (`window.location.replace`), which discards protected Router
  Cache entries. Identity changes clear the session cache in `AuthProvider`.
  No path can restore protected cached content after the session ends.
- No caching behaviour was expanded.

## 4. `hasUnownedData` investigation

Result: **no defect confirmed; no change made.**

- `has_unowned_data()` is a `SECURITY DEFINER`, `stable` SQL function that
  returns a boolean, granted only to `authenticated`.
- `hasUnownedData()` returns `ok(Boolean(data))`, which correctly handles a
  boolean result, and is only consumed by `ClaimUnownedDataDialog`.
- The dialog waits for `ready` and a user, runs once per mount, and cancels its
  state write on unmount. A failed RPC is silent (no prompt) rather than a false
  prompt.
- The settings health probe is separate (`/auth/v1/health` plus a
  `stores` count) and is correctly auth-gated. It is not coupled to
  `hasUnownedData`.

Changing either function would require SQL and is not justified by a confirmed
defect.

## 5. Duplicated app version declarations

> **Superseded by Phase 9/10.** The manifest `version` field was removed and
> the service worker is now keyed by a per-commit build id, not the release
> version. `package.json` is the only release version (`4.0.0` at release).
> The text below is kept as the Phase 5 record.

Version `3.1.0` was declared in three places at the time of this phase:

- `package.json` → `version`;
- `public/manifest.webmanifest` → `version`;
- `public/sw.js` → `CACHE_VERSION = "gt-v3.1.0"`.

`next.config.ts` already derives `NEXT_PUBLIC_APP_VERSION` from `package.json`,
so the settings footer has a single source.

Recommendation: keep `package.json` as the canonical source and, in a future
release step, generate the manifest `version` and the service-worker cache name
from it (for example a small prebuild script that rewrites both files, or a
`manifest.ts` route plus a build-time cache-version constant). The release
version bump is deliberately deferred; no version numbers were changed in this
phase.

## 6. Changed files

Added:

- `src/components/ui/Overlay.tsx`
- `src/components/ui/SegmentedControl.test.tsx`
- `src/components/icons/SupabaseIcon.tsx`
- `docs/verification/PHASE5-FUNCTIONAL.md`

Modified:

- `src/index.css` — `animate-page` fill mode
- `src/components/ui/index.ts` — export `Overlay`
- `src/components/ui/SegmentedControl.tsx` — ARIA keyboard pattern, 44 px
- `src/components/purchases/EditPurchaseSheet.tsx`,
  `src/components/purchases/RecordPaymentSheet.tsx`,
  `src/components/feedback/ConfirmDialog.tsx`,
  `src/components/auth/ClaimUnownedDataDialog.tsx`,
  `src/components/settings/AIFunctionsPanel.tsx` — use `Overlay`
- `src/components/feedback/AsyncContent.tsx` — announced loading fallback
- `src/components/layout/ErrorState.tsx` — `role="alert"`
- `src/components/skeletons/SkeletonPrimitives.tsx`,
  `src/components/skeletons/PageSkeletons.tsx` — loading status and matching
  sizes
- `src/components/pwa/OfflineBanner.tsx`, `src/app/offline/page.tsx` — accurate
  offline copy
- `src/components/settings/SupabaseStatusSection.tsx` — integration icons and
  Recheck touch target
- `src/screens/PurchaseDetailPage.tsx`, `src/screens/AddPurchasePage.tsx`,
  `src/screens/CreditLedgerPage.tsx`, `src/app/(public)/blocked/page.tsx` —
  touch targets; delete-payment revalidation id
- `src/app/actions/purchases.ts`, `src/app/actions/payments.ts` — Router Cache
  invalidation gaps
- `src/app/actions/actions.test.ts` — coverage for both invalidation fixes
- `src/components/skeletons/skeletons.test.tsx` — assert the page-specific
  fallback (not the generic spinner) is used
- `docs/verification/PERF-PHASE4.md` — status corrected to the local commits
- `docs/verification/PRERELEASE-CHECKLIST.md` — Phase 5 live checks

## 7. Verification

Run on the local tree:

- `npx tsc --noEmit` — pass
- `npm run lint` — pass, 0 warnings
- `npm test` — 17 files, 237 tests pass
- `npm run build` — pass; all nine app routes plus `/login`, `/blocked`,
  `/offline`, `/auth/session` and `/auth/signout`

## 8. Limitations and deferred live checks

No authenticated browser, second account or live database was available, so the
following remain on `PRERELEASE-CHECKLIST.md` section E:

- visual confirmation that sheets and dialogs are viewport-fixed on every route;
- real touch-target measurement on iOS/Android;
- focus order, focus restoration and screen-reader announcements in Safari,
  Chrome and TalkBack/VoiceOver;
- overlay stacking over the elastic dock and safe-area insets;
- background scroll lock on iOS Safari;
- offline banner and `/offline` wording in a real offline session;
- Supabase brand-mark appearance in light and dark themes.

No full UI redesign, no dependency added, no SQL or schema change, and no
release version bump.
