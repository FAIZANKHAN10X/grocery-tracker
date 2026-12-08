# Phase 7 — Page redesign across the System Ledger

Status: **implemented locally, awaiting visual approval. Not pushed, merged or
deployed. Phase 8 not started.**

Base: `b565060 feat(design): establish System Ledger foundation and redesign Home`

No dependencies, SQL, migrations, RPC, RLS, auth, caching or financial behaviour
changed. No new routes. The elastic dock geometry, physics, hit targets,
minimisation and clearance were not touched.

## 1. Scope

Phase 7 carries the approved System Ledger language from Home into every working
surface, in the required order. Each screen keeps its existing data path,
filters, pagination, validation and financial actions; only composition,
hierarchy and shared primitives changed.

- **Ledger** — outstanding balance is now the page anchor: large total, section
  label, count, and the same condensing scroll-edge signature as Home. Selection
  is a first-class state with a selected-due figure, page/all actions, clear
  state, ledger rows (owed amount, status, total/paid beneath), and the payment
  date/action bar fixed above the dock. Pagination, global-balance selection and
  off-page settlement reporting are unchanged.
- **Purchases** — one integrated filter surface (search, range, status), date
  sections with day totals, clearer row hierarchy, and a compact pager. Debounce,
  database search, status/range filters and cached paging state are preserved.
- **Purchase detail** — receipt composition: date eyebrow, store title, large
  total, paid/remaining split, grouped items with a total footer, note group,
  payment history, and a sticky pay CTA showing the remaining amount. Edit,
  record-payment and delete flows are unchanged.
- **Add / edit purchase** — native grouped form (Trip, Items, Payment) instead of
  stacked cards; receipt composer with live line total and edit/remove actions;
  sticky save above the dock. Validation, draft maths, payment modes and
  submission are unchanged. The edit sheet inherits the shared inputs.
- **Payments** — chronological date sections with negative day totals, store/note
  meta, success-toned amounts, and the same pager contract.
- **Stores** — one grouped list with the new `Monogram`, trips/spend meta, and
  owed/settled amount. Statistics use only existing denormalized store fields.
- **Reports** — period hero, three-metric strip (stacked under 375px), payment
  mix with labelled rows and percentages, ranked store bars, and open credit.
  Every figure comes from the existing report service; no trends, categories,
  budgets or history were invented.
- **Settings** — inset grouped sections retained; the appearance block stays
  stacked; integrations keep their own container; AI Functions is now a standard
  row with a badge inside Support; sign-out remains last. Integration marks and
  functionality are unchanged.

Supporting work:

- Added `Monogram` (one monogram system for stores, receipts and report rows).
- Added `groupByDate` / `dateGroupLabel` for consecutive date sections; order is
  preserved and nothing is re-sorted.
- Updated `PurchaseListItem` (ledger and default) and `PaymentListItem` for the
  new money hierarchy, including an optional `showDate` for grouped payment
  lists.
- Every route skeleton was rewritten to mirror its final composition: grouped
  date sections, ledger balance anchor, receipt detail, reports hero/mix/bars,
  grouped purchase form and the simplified Settings rows.

## 2. Key implementation notes

### Money hierarchy

All money renders through `Money` (single INR formatter, split paise, one
accessible full string). Row money is 14–15px/600; section money is 12px/500
labels with tabular values; hero money is
`clamp(2.25rem, 11vw, 3.25rem)` so even long INR values fit 320px without
horizontal overflow. `splitDecimals={false}` is used in tight inline metrics so
paise stay full-size.

### Grouped lists and dividers

Lists use opaque `bg-surface` containers with `grouped-list` inset dividers
aligned to the text column. No list uses a border plus a shadow. Section labels
are 12px uppercase `ink-muted`; counts and day totals sit on the same baseline.

### Ledger selection

The existing intersection of selection with current open balances is preserved.
The selection card replaces the balance anchor while selecting, so the selected
due amount and the global outstanding total are never shown as if they were the
same number. The settlement bar remains fixed above the dock and keeps the date
input, total, busy state and error line.

### Receipt detail

The detail page does not use a stat grid. It reads as a receipt: identity and
date, one total, then the paid/remaining split, line items, and payments. The
remaining amount is repeated in the sticky action so the user never has to
scroll back to know what the next payment is for.

### Forms

The purchase form is grouped, not card-stacked. Labels stay attached to inputs,
the composer states the line total, and the save control is sticky above the
dock so it stays reachable while the keyboard is open. Nothing in the submit or
draft calculation path was modified.

## 3. Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | 18 files, 240 tests pass |
| `npm run build` | pass (Next.js 16.4.6, 16 routes) |
| Impeccable `detect` on changed UI source | 0 anti-patterns; 3 advisory notes |
| Impeccable `detect` on all components/screens/layouts/CSS | 0 anti-patterns; same 3 advisories |
| Graphify `update .` | refreshed (AST-only) |

The three advisories are the pre-existing spring easings in the approved elastic
dock and sheet motion (`--ease-spring`, `slide-up-spring`). They are retained
because the dock contract is explicitly out of scope.

Impeccable’s source scan uses regex matching; element-level tiny-text and
low-contrast rules did not run. Authenticated screens cannot be scanned without
a sign-in, and no isolated browser profile or screenshot flow was permitted.
Contrast therefore remains based on the Phase 6 token-pair calculations
(`ink-subtle` on light canvas is the lowest pair at 4.69:1; the scroll-edge bar
prints in solid `ink`).

## 4. Not verified here — manual pre-release

The redesigned screens are authenticated and were not rendered by the agent.

- Ledger, Purchases, Purchase detail, Add purchase, Payments, Stores, Reports and
  Settings at 320, 360, 390, 420 and desktop widths, light and dark.
- Scroll-edge signature on Ledger at the exact threshold; confirm no flicker and
  that the compact amount stays legible over frosted content.
- Ledger selection bar with the on-screen keyboard and the dock; off-page
  selection confirmation copy.
- Purchase detail sticky pay CTA with the dock and browser chrome.
- Add purchase composer with the keyboard open; sticky save reachability.
- Reports metric strip stacking below 375px and long INR values at 320px.
- Skeleton → content handoff with no vertical jump on every redesigned route.
- Reduced motion, reduced transparency, increased contrast on hardware.
- Safari and ProMotion performance; GPU layer counts; touch targets and
  one-handed reach.
