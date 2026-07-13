-- Phase 6.1: Core domain tables for personal grocery expense & credit tracker.
-- No auth columns, no RLS — those land in later phases.
-- Money uses numeric(12,2) (INR paise precision). Frontend maps snake_case → camelCase in services.
-- Purchase status is NOT stored; services derive it from total_amount and amount_paid.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- stores
-- Optional place-of-purchase context (not CRM customers).
-- ---------------------------------------------------------------------------

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),

  constraint stores_name_not_blank check (char_length(trim(name)) > 0)
);

-- Case-insensitive uniqueness: "DMart" and "dmart" are the same store.
create unique index stores_name_lower_uidx on public.stores (lower(trim(name)));
create index stores_created_at_idx on public.stores (created_at desc);

create trigger stores_set_updated_at
before update on public.stores
for each row
execute function public.set_updated_at();

comment on table public.stores is
  'Places the user shops. Optional context on purchases; not multi-tenant customers.';

-- ---------------------------------------------------------------------------
-- purchases
-- One shopping trip / receipt session (aggregate root).
-- Settlement amounts stored; payment status derived in the service layer.
-- ---------------------------------------------------------------------------

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores (id) on delete set null,
  purchase_date date not null,
  total_amount numeric(12, 2) not null default 0,
  amount_paid numeric(12, 2) not null default 0,
  balance_remaining numeric(12, 2) not null default 0,
  receipt_number text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),

  constraint purchases_total_amount_nonneg check (total_amount >= 0),
  constraint purchases_amount_paid_nonneg check (amount_paid >= 0),
  constraint purchases_balance_remaining_nonneg check (balance_remaining >= 0),
  constraint purchases_amount_paid_lte_total check (amount_paid <= total_amount)
);

create index purchases_store_id_idx on public.purchases (store_id);
create index purchases_purchase_date_idx on public.purchases (purchase_date desc);
create index purchases_created_at_idx on public.purchases (created_at desc);
create index purchases_receipt_number_idx
  on public.purchases (receipt_number)
  where receipt_number is not null;
-- Credit ledger: open balances
create index purchases_open_balance_idx
  on public.purchases (balance_remaining desc)
  where balance_remaining > 0;

create trigger purchases_set_updated_at
before update on public.purchases
for each row
execute function public.set_updated_at();

comment on table public.purchases is
  'Grocery shopping trips (receipts). Status is derived in services from total_amount and amount_paid.';

comment on column public.purchases.receipt_number is
  'Optional external/shop receipt reference for future use; nullable.';

-- ---------------------------------------------------------------------------
-- purchase_items
-- Line items belonging to a purchase session.
-- ---------------------------------------------------------------------------

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  name text not null,
  quantity numeric(12, 3) not null default 1,
  unit_price numeric(12, 2) not null,
  total_price numeric(12, 2) not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),

  constraint purchase_items_name_not_blank check (char_length(trim(name)) > 0),
  constraint purchase_items_quantity_positive check (quantity > 0),
  constraint purchase_items_unit_price_nonneg check (unit_price >= 0),
  constraint purchase_items_total_price_nonneg check (total_price >= 0)
);

create index purchase_items_purchase_id_idx on public.purchase_items (purchase_id);
create index purchase_items_name_idx on public.purchase_items (lower(name));

create trigger purchase_items_set_updated_at
before update on public.purchase_items
for each row
execute function public.set_updated_at();

comment on table public.purchase_items is
  'Grocery lines on a purchase. total_price is the charged amount for the line (INR).';

-- ---------------------------------------------------------------------------
-- payments
-- Money applied to a purchase (initial or subsequent pay-downs).
-- ---------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  amount numeric(12, 2) not null,
  payment_date date not null,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),

  constraint payments_amount_positive check (amount > 0)
);

create index payments_purchase_id_idx on public.payments (purchase_id);
create index payments_payment_date_idx on public.payments (payment_date desc);
create index payments_created_at_idx on public.payments (created_at desc);

create trigger payments_set_updated_at
before update on public.payments
for each row
execute function public.set_updated_at();

comment on table public.payments is
  'Payments toward a purchase. Settlement math lives in the service layer for now.';
