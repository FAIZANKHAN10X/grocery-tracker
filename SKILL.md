# Grocery Tracker — Project Skill

Engineering handbook and source of truth for this repository.

---

# Product

**Personal grocery expense and credit tracker** for one person.

The user buys groceries (often on cash or store credit) and wants to track:

- What they bought
- How much they paid
- What they still owe (credit / partial)
- Spending over time
- Optional **store name** (where the purchase happened)

This is **not** a shop-owner CRM, POS, or multi-customer ledger.

### Current phase

- **Next.js App Router** + Supabase-backed service layer
- Mock package retained under `services/mock` (not wired)
- Mobile-first, low-end-device friendly
- **Auth (Google) + RLS live**; transactional write RPCs in Postgres
- Settings shows a **read-only** Supabase integration status card
- Deploy: **Vercel**

### Future phase

- Realtime / offline as needed

---

# Core concepts

| Concept | Meaning |
|---------|---------|
| **Purchase** | A shopping trip / receipt session (not a single SKU) |
| **PurchaseItem** | One grocery line on a purchase |
| **Payment** | Money the user paid toward a purchase |
| **Store** | Optional place of purchase (context only) |
| **LedgerSummary** | Personal totals: spent, paid, credit remaining |

A **Purchase** has many **PurchaseItems** and many **Payments**.

Status on a purchase (derived from amounts):

- **paid** — fully paid
- **partial** — some paid, balance remains
- **credit** — nothing paid yet; full amount owed

Currency: **INR** via centralized `formatCurrency()` (`en-IN`).

---

# Screens & routes

| Path | Screen |
|------|--------|
| `/` | Dashboard — personal spend & credit snapshot |
| `/purchases` | Purchase history (receipt summaries) |
| `/purchases/new` | New purchase (multi-item receipt) |
| `/purchases/:purchaseId` | Purchase detail + record payment |
| `/ledger` | Credit ledger — open balances only (`remaining > 0`) |
| `/stores` | Stores the user has bought from (grouping only) |
| `/payments` | Payment history |
| `/reports` | Simple spending reports |
| `/settings` | App settings / secondary links |

Bottom nav (primary): **Home · Purchases · Add · Ledger · More**

Payments, Stores, Reports are reachable from More/Settings and in-app links.

---

# Engineering principles

- Maintainability before speed
- Readability over cleverness
- Small focused components
- Composition over duplication
- One clear responsibility per file
- Prefer simple structure over clever abstractions

---

# AI agent behavior

Before changing code:

1. Inspect existing architecture
2. Reuse components, utilities, and services
3. Keep changes scoped to the request
4. Do not rewrite working code without reason
5. Verify the build
6. Update docs and logs after every completed task

Never invent a second data-access path or parallel domain model.

---

# Tech stack

- React 19 + TypeScript + Next.js (App Router)
- Tailwind CSS v4 (PostCSS)
- Lucide icons
- date-fns
- clsx + tailwind-merge
- Framer Motion only if lightweight and justified (prefer CSS)

Backend: Supabase (browser client, no auth yet). Hosting: Vercel.

---

# Folder structure

```
src/
  assets/
  components/
    feedback/     # AsyncContent, etc.
    layout/       # shell, empty/loading/error
    lists/        # PurchaseListItem, PaymentListItem
    ui/           # Button, Card, Input, …
  constants/      # shared filter options
  data/           # seed data — services/mock only
  hooks/
  layouts/
  app/           # Next.js App Router routes
  screens/       # screen components
  services/
    index.ts      # PUBLIC API for UI
    result.ts
    mock/         # mock implementations
  types/
  utils/
```

Docs: `docs/`, logs: `logs/`, this file: `SKILL.md`.

---

# Architecture

```
Page → Hook / form → @/services → services/supabase (live)
                               → services/mock (kept, not default)
```

Rules:

1. Pages and components call **`@/services` only**.
2. Never import `@/data`, `@/services/mock`, or `@/lib/supabase` from UI code.
3. Never put Supabase client usage in components — only in `services/supabase/*` and `lib/supabase.ts`.
4. Services return `ServiceResult<T>`.
5. Mock and Supabase implementations share the same public function names.
6. DB is snake_case; domain is camelCase — mapping only in the service layer.

Example public API:

```
getPurchases / getPurchaseById / getPurchaseDetail / createPurchase / updatePurchase / deletePurchase
getPayments / createPayment / updatePayment / deletePayment
getStores / getStoreById / getStoreDetail / createStore
getLedgerSummary / getDashboardData / getReportData
```

`createPurchase` accepts multiple items + paymentMode (`paid` | `partial` | `credit`).
Initial payment is recorded automatically when paid/partial.
`createPayment` / payment delete-update resync purchase settlement in the service layer.
`getPurchases({ openOnly: true })` powers the credit ledger.
Dashboard `openTotal` is all-time; period filters spent/paid/recent only.

---

# Domain models (frontend)

```
Store
Purchase          // session: date, storeId?, items[], totalAmount, paid, remaining, status
PurchaseItem      // name + price line on a purchase
Payment           // tied to purchaseId
LedgerSummary
PurchaseWithStore // list enrichment
PaymentWithDetails
StoreDetail
DashboardData
```

Mapping DB rows → domain types happens only in the service layer.

Future tables (indicative): `stores`, `purchases`, `purchase_items`, `payments` — snake_case in DB, camelCase in app.

---

# Naming

| Kind | Pattern |
|------|---------|
| Pages | `DashboardPage.tsx` |
| Layouts | `AppLayout.tsx` |
| Hooks | `useAsync` |
| Services | verb functions via `@/services` |
| Types | `Purchase`, `Store`, `PaymentStatus` |
| Seed IDs | `store_`, `pur_`, `pay_` |

---

# Performance (low-end first)

- Mobile-first layouts (~320px+)
- Prefer CSS over heavy animation
- Small list UIs; keep previous data while refreshing filters
- Avoid large deps and premature global state

---

# UI guidelines

- Personal finance feel — calm, practical, not admin CRM
- Bottom navigation, large touch targets
- Status colors: paid green · partial amber · credit red
- Optional store shown as secondary context on purchase rows

---

# TypeScript

- Strict mode
- `import type` for type-only imports
- No enums — string unions
- Centralize domain types in `src/types`

---

# Definition of done

- Feature works; build passes
- Loading / empty / error where data is loaded
- Mobile layout sane
- Docs + logs updated

---

# Logging (required after every task)

Update without being asked:

1. `logs/DEVLOG.md`
2. `logs/TODO.md`
3. `logs/SESSION.md` (what changed, files created/modified, issues, next step)
4. `logs/DECISIONS.md` when a technical/product decision is made

---

# Supabase

1. Client: `src/lib/supabase.ts` (browser anon key only)
2. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (copy `.env.example` → `.env.local`)
3. Env-only configuration — no localStorage/project override exists. Never use service_role.
4. Implementations: `src/services/supabase/*`
5. Public API: `src/services/index.ts` re-exports Supabase
6. Auth (Google) + RLS own-data policies are live; claim RPC self-disables after first claim
7. Multi-step writes (payments, purchases + items, settlement resyncs) must go through the transactional Postgres RPCs in `supabase/migrations/20260824090100_integrity_rpcs.sql` — never re-introduce client-side insert-then-resync chains

---

# What not to do

- No customer management, CRM, multi-tenant shop-owner flows
- No importing seed data into pages
- No backend SDK in components
- No desktop-first layout
- No unrelated features during refactors
