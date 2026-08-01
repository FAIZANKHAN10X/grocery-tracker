# Architecture

## Overview

```
Pages (src/app) → screens → hooks / forms → @/services → services/supabase (live)
                                                     → services/mock (retained, unused by default)
```

UI never imports seed data, mock internals, or the Supabase client.

Snake_case DB rows are mapped to camelCase domain types in `services/supabase/mappers.ts`.

## Stack

- **Next.js App Router** + React 19 + TypeScript
- Tailwind CSS v4 via PostCSS
- Browser Supabase client (`src/lib/supabase.ts`)
- Hosting: Vercel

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

Money display: **INR** via `utils/format.formatCurrency` only.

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
| `/settings` | More / settings |

Legacy redirects: `/customers/*` → `/stores`, `/home` → `/`.

## Folders

| Path | Role |
|------|------|
| `src/app` | Next.js App Router |
| `src/screens` | Screen components |
| `src/layouts` | App chrome |
| `src/components/*` | UI, layout, lists, feedback |
| `src/services` | Public API |
| `src/services/mock` | Mock implementations only |
| `src/data` | Seed (mock only) |
| `src/types` | Domain types |
| `src/utils` | Pure helpers |
| `src/constants` | Filter option lists |
| `src/lib/supabase.ts` | Browser client (reinitable) |

## Supabase client

1. Optional `localStorage` key `grocery-tracker.supabase` → `{ url, anonKey }`
2. Else `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. `reinitSupabaseClient()` after local config changes (Settings later)

No auth / RLS in this phase. Never use service_role in the app.
