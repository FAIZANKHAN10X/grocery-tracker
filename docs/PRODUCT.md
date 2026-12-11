# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person tracking their own household grocery spending, usually on a phone, often immediately after leaving a shop. They buy regularly at the same few stores, sometimes pay in full, sometimes buy on credit, and sometimes pay part of a bill later. They want a personal khata, not a spreadsheet and not a shop-owner CRM.

## Product Purpose

Know what was spent on groceries, what has already been paid, and what is still owed — in under 30 seconds. Logging a trip should be faster than forgetting it, and the outstanding balance should always be one glance away.

## Positioning

Every payment is attached to a specific purchase, so each receipt keeps one honest equation: total = paid + remaining. That makes partial payments understandable and auditable against the shop that is owed. The product is deliberately single-user; it is not a customer ledger, POS, inventory system, or bank aggregator.

## Operating Context

- Mobile-first installable PWA used one-handed in or after a shop.
- Currency is INR; all money display goes through the existing formatter.
- Purchases contain line items, an optional store, a date, and a settlement state.
- Payments are recorded against one purchase and keep a chronological history.
- Reports use week / month / all-time periods over the same financial data.
- Supabase is authoritative; offline use is a shell only, with no editing queue.
- Google sign-in and row-level security scope all rows to the one owner.

## Capabilities and Constraints

- Purchases: list, search, filter, add with multiple items, view, edit, delete.
- Payments: list, record against a purchase, and delete with recomputed totals.
- Stores: list, detail, spend and credit totals; a new store is created from Add purchase.
- Ledger: open balances, multi-select summary, per-store filtering.
- Reports: period-scoped spend, paid, credit, payment-status counts, top stores.
- Dashboard: period summary, live open credit, needs-attention rows, recent trips.
- Settings: appearance (system/light/dark), integration status, account actions.
- PWA shell cached for offline launch; financial reads and all writes require network.
- Installed app offers an explicit update banner; a deploy never reloads the page on its own or interrupts a save.
- No multi-user accounts, bank aggregation, inventory, recipes, or export in v1.
- Money math runs in transactional Postgres RPCs; the UI never applies optimistic monetary updates.
- Stack: Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Supabase.
- Preserve the elastic bottom-navigation geometry, spring driver, hit targets, scroll minimisation and indicator behaviour.

## Brand Commitments

- Name: Grocery Tracker.
- Voice: plain, personal, calm; no corporate CRM or point-of-sale language.
- Currency and number formatting stay Indian (INR, en-IN grouping).
- The existing brand mark may appear on authentication and settings surfaces, not as persistent app chrome.

## Evidence on Hand

- Live Supabase-backed data for the signed-in owner.
- A retained mock service for automated tests and development; it is not the default runtime.
- No testimonials, customer logos, benchmarks, or commercial claims exist and none may be invented.
- Any demonstration data added for design review must be labelled synthetic.

## Product Principles

1. Outstanding balance first; everything else supports it.
2. Capture must be faster than forgetting.
3. Money must always add up, visibly and in storage.
4. One thumb, 44px targets, no clutter.
5. Offline states tell the truth: the shell works, editing does not.

## Accessibility & Inclusion

- Minimum 44 × 44 CSS px touch targets for interactive controls.
- WCAG AA contrast in both light and dark themes, including status text.
- Status never relies on colour alone: label plus icon or dot.
- Full keyboard operation and visible focus for dialogs, segmented controls and forms.
- Respect reduced motion and reduced transparency.
- Screen-reader names for icon-only controls; one accessible title per screen.
