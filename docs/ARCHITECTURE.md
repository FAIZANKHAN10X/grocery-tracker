# Architecture

## Overview

```
Pages (src/app) → screens → hooks / forms → @/services → services/supabase (live)
                                                     → services/mock (dev only)
```

UI never imports seed data, mock internals, or the Supabase client directly.
Snake_case database rows are mapped to camelCase domain types in
`src/services/supabase/mappers.ts`.

## Stack

- **Next.js 16 App Router** + React 19 + TypeScript
- Tailwind CSS v4 via PostCSS
- Supabase browser/server clients (`src/lib/supabase*`), Google OAuth, RLS
- Hosting: Vercel by default; any Node 24 host works

## Domain

| Type | Role |
|------|------|
| `Purchase` | Shopping trip / receipt: date, optional store, items[], totals, settlement |
| `PurchaseItem` | Line on a receipt (`name`, `price`) |
| `Payment` | Payment against a purchase session |
| `Store` | Place of purchase (not a customer) |
| `LedgerSummary` | `totalSpent`, `totalPaid`, `totalCredit`, counts |
| `PurchaseWithStore` | List enrichment with `storeName` |
| `PaymentWithDetails` | List enrichment with purchase label + store |

Money is INR via `src/utils/format.ts` only. Domain math lives in
`src/utils/money.ts` and the Postgres RPCs.

## Public services (`@/services`)

- Purchases: `getPurchases`, `getPurchaseById`, `createPurchase`, …
- Payments: `getPayments`, `createPayment`, …
- Stores: `getStores`, `getStoreById`, `getStoreDetail`, `createStore`, …
- Ledger: `getLedgerSummary`, `getDashboardData`, `getReportData`

All return `ServiceResult<T>`.

## Routes

| Path | Screen |
|------|--------|
| `/` | Dashboard |
| `/purchases` | Purchase list |
| `/purchases/new` | Add purchase |
| `/purchases/[purchaseId]` | Purchase detail |
| `/ledger` | Credit ledger |
| `/stores` | Stores list |
| `/payments` | Payments |
| `/reports` | Reports |
| `/settings` | Settings |
| `/login`, `/blocked` | Public auth screens |

Legacy redirects: `/customers/*` → `/stores`, `/home` → `/`.

## Folders

| Path | Role |
|------|------|
| `src/app` | Next.js App Router, actions, route handlers |
| `src/screens` | Screen components |
| `src/layouts` | App chrome |
| `src/components/*` | UI, layout, lists, feedback |
| `src/services` | Public API (Supabase live, mock dev) |
| `src/hooks` | Client data/state hooks |
| `src/lib` | Auth, Supabase clients, caching, PWA, perf |
| `src/types` | Domain types |
| `src/utils` | Pure helpers |
| `supabase/migrations` | Schema, RLS, RPCs |

## Authentication and authorization

1. `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are the sole
   configuration source (no localStorage/project override).
2. The proxy refreshes the session and enforces route access; server layouts,
   pages, and every server action re-check independently.
3. The allowlist (`ALLOWED_USER_IDS` / `ALLOWED_USER_EMAILS`) gates sign-in per
   deployment. With both unset, the gate is disabled (development only).
4. RLS scopes rows to `user_id = auth.uid()`; the ownership trigger fills
   `user_id` on insert. `claim_unowned_data` self-disables after the first
   claim.
5. The browser uses the anon key only. Never use `service_role` in the app.

## Money writes

Multi-step writes run as transactional Postgres RPCs (`create_purchase_with_items`,
`replace_purchase_items`, `record_payment`, `update_payment_fields`,
`delete_payment`, settlement and item helpers). Do not reimplement them on the
client. See [DATABASE.md](DATABASE.md).

## Related docs

- [SELF_HOSTING.md](SELF_HOSTING.md) — deployment from scratch
- [DATABASE.md](DATABASE.md) — schema, RLS, RPCs
- [TESTING.md](TESTING.md) — test strategy
- [PRIVACY.md](PRIVACY.md) — data handling
