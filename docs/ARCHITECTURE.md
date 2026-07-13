# Architecture

## Overview

```
Pages → hooks / forms → @/services → services/supabase (live)
                                   → services/mock (retained, unused by default)
```

UI never imports seed data, mock internals, or the Supabase client.

Snake_case DB rows are mapped to camelCase domain types in `services/supabase/mappers.ts`.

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

- Purchases: `getPurchases`, `getPurchaseById`, `createPurchase`
- Payments: `getPayments`, `createPayment`
- Stores: `getStores`, `getStoreById`, `getStoreDetail`, `createStore`
- Ledger: `getLedgerSummary`, `getDashboardData`

All return `ServiceResult<T>`.

## Routes

| Path | Page |
|------|------|
| `/` | Dashboard |
| `/purchases` | Purchase list |
| `/purchases/new` | Add purchase |
| `/ledger` | Credit ledger |
| `/stores` | Stores list |
| `/payments` | Payments |
| `/reports` | Reports |
| `/settings` | More / settings |

Legacy `/customers/*` redirects to `/stores`.

## Folders

| Path | Role |
|------|------|
| `src/pages` | Screens |
| `src/layouts` | App chrome |
| `src/components/*` | UI, layout, lists, feedback |
| `src/services` | Public API |
| `src/services/mock` | Mock implementations only |
| `src/data` | Seed (mock only) |
| `src/types` | Domain types |
| `src/utils` | Pure helpers (`money`, `format`, `dateRange`, `string`) |
| `src/constants` | Filter option lists |

## Supabase swap

1. Implement same exports under `services/supabase/`  
2. Re-point `services/index.ts`  
3. Pages unchanged  

Optional: `VITE_DATA_SOURCE=mock|supabase`.
