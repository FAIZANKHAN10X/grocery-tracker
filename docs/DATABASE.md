# Database

Grocery Tracker uses Supabase Postgres with Row Level Security. The app never
connects with a privileged key; every request runs as the signed-in user.

## Tables

| Table | Purpose | Key columns |
|-------|---------|-------------|
| `stores` | Places the user shops (context, not CRM customers) | `id`, `name`, `notes`, timestamps |
| `purchases` | One shopping trip / receipt | `store_id`, `purchase_date`, `total_amount`, `amount_paid`, `balance_remaining`, `receipt_number`, `notes` |
| `purchase_items` | Line items on a purchase | `purchase_id`, `name`, `quantity`, `unit_price`, `total_price` |
| `payments` | Money applied to a purchase | `purchase_id`, `amount`, `payment_date`, `note` |

Every table has `id uuid` (default `gen_random_uuid()`), `created_at` and
`updated_at` (maintained by `set_updated_at()`). Money is `numeric(12,2)` in
INR (paise precision); quantities are `numeric(12,3)`. Purchase status is not
stored — it is derived from the amounts.

## Ownership and RLS

- `auth_ownership_columns` adds `user_id uuid` to all four tables and a
  `set_row_owner()` trigger that fills it from `auth.uid()` on insert.
- `auth_enable_rls` enables RLS and creates select/insert/update/delete
  policies scoped to `user_id = auth.uid()` on every table.
- `claim_guard` makes `claim_unowned_data()` one-shot: it refuses to run once
  any row is owned.
- `has_unowned_data()` and `claim_unowned_data()` support migrating legacy
  unowned rows. They are not needed on a fresh database.

The service layer maps snake_case rows to camelCase domain types in
`src/services/supabase/mappers.ts`.

## RPCs

All multi-step or money-affecting writes are transactional Postgres functions:

| Area | Functions |
|------|-----------|
| Purchase writes | `create_purchase_with_items`, `replace_purchase_items`, `add_purchase_item`, `update_purchase_item`, `delete_purchase_item`, `recompute_purchase_from_items` |
| Payments | `record_payment`, `update_payment_fields`, `delete_payment` |
| Settlement | `resync_purchase_settlement`, `settle_purchases` |
| Reads / aggregation | `get_store_totals`, `get_ledger_summary`, `search_purchases`, `search_payments` |
| Legacy migration | `has_unowned_data`, `claim_unowned_data` |

Do not reimplement these calculations in the client. If a write touches money,
it belongs in a transactional RPC.

## Migration order

Apply files in filename order:

1. `create_core_tables` — tables, indexes, `updated_at` triggers
2. `auth_ownership_columns` — `user_id`, ownership trigger, claim RPCs
3. `auth_enable_rls` — RLS and policies
4. `claim_guard` — one-shot claim protection
5. `integrity_rpcs` — transactional purchase/payment RPCs
6. `settle_purchases` — settlement RPCs
7. `phase3_search_aggregation` — search and totals RPCs

For an existing database with unowned rows, apply 1–2, sign in and claim, verify
no `user_id` is null, then apply 3–7. See
[SELF_HOSTING.md](SELF_HOSTING.md#3-apply-the-database-migrations).

## Adding a migration

Create a new timestamped file in `supabase/migrations/`; never edit an applied
one. Include RLS/policy changes in the same change set as the table change, and
add tests for new RPC behaviour where practical.

## Backups

Use Supabase's scheduled backups or `pg_dump` before applying migrations to a
database with real data. Financial data is user-owned; treat exports as
sensitive.
