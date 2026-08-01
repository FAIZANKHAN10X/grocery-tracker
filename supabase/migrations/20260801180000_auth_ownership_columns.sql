-- Feature 3 / Migration A: Ownership columns, indexes, owner trigger, claim RPCs.
-- Safe additive migration: user_id nullable so existing rows stay readable.
-- RLS is intentionally NOT enabled here — apply Migration B only after data is claimed.
-- Never use service_role in the app; RPCs use auth.uid().

-- ---------------------------------------------------------------------------
-- 1. Ownership columns (nullable for existing rows)
-- ---------------------------------------------------------------------------

alter table public.stores
  add column if not exists user_id uuid references auth.users (id) on delete cascade;

alter table public.purchases
  add column if not exists user_id uuid references auth.users (id) on delete cascade;

alter table public.purchase_items
  add column if not exists user_id uuid references auth.users (id) on delete cascade;

alter table public.payments
  add column if not exists user_id uuid references auth.users (id) on delete cascade;

create index if not exists stores_user_id_idx on public.stores (user_id);
create index if not exists purchases_user_id_idx on public.purchases (user_id);
create index if not exists purchase_items_user_id_idx on public.purchase_items (user_id);
create index if not exists payments_user_id_idx on public.payments (user_id);

-- Store names unique per user (multi-user ready). Drop global unique if present.
drop index if exists public.stores_name_lower_uidx;
create unique index if not exists stores_name_lower_per_user_uidx
  on public.stores (user_id, lower(trim(name)))
  where user_id is not null;

comment on column public.stores.user_id is 'Owner (auth.users). Null = unowned legacy row until claimed.';
comment on column public.purchases.user_id is 'Owner (auth.users). Null = unowned legacy row until claimed.';
comment on column public.purchase_items.user_id is 'Owner (auth.users). Null = unowned legacy row until claimed.';
comment on column public.payments.user_id is 'Owner (auth.users). Null = unowned legacy row until claimed.';

-- ---------------------------------------------------------------------------
-- 2. Force owner on INSERT (services need not pass user_id)
-- ---------------------------------------------------------------------------

create or replace function public.set_row_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  new.user_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists stores_set_owner on public.stores;
create trigger stores_set_owner
before insert on public.stores
for each row
execute function public.set_row_owner();

drop trigger if exists purchases_set_owner on public.purchases;
create trigger purchases_set_owner
before insert on public.purchases
for each row
execute function public.set_row_owner();

drop trigger if exists purchase_items_set_owner on public.purchase_items;
create trigger purchase_items_set_owner
before insert on public.purchase_items
for each row
execute function public.set_row_owner();

drop trigger if exists payments_set_owner on public.payments;
create trigger payments_set_owner
before insert on public.payments
for each row
execute function public.set_row_owner();

-- ---------------------------------------------------------------------------
-- 3. Security-definer RPCs for one-time unowned-data claim
-- ---------------------------------------------------------------------------

create or replace function public.has_unowned_data()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    exists (select 1 from public.stores where user_id is null limit 1)
    or exists (select 1 from public.purchases where user_id is null limit 1)
    or exists (select 1 from public.purchase_items where user_id is null limit 1)
    or exists (select 1 from public.payments where user_id is null limit 1);
$$;

revoke all on function public.has_unowned_data() from public;
grant execute on function public.has_unowned_data() to authenticated;

create or replace function public.claim_unowned_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  n_stores int;
  n_purchases int;
  n_items int;
  n_payments int;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  update public.stores
  set user_id = uid, updated_at = timezone('utc', now())
  where user_id is null;
  get diagnostics n_stores = row_count;

  update public.purchases
  set user_id = uid, updated_at = timezone('utc', now())
  where user_id is null;
  get diagnostics n_purchases = row_count;

  update public.purchase_items
  set user_id = uid, updated_at = timezone('utc', now())
  where user_id is null;
  get diagnostics n_items = row_count;

  update public.payments
  set user_id = uid, updated_at = timezone('utc', now())
  where user_id is null;
  get diagnostics n_payments = row_count;

  return jsonb_build_object(
    'ok', true,
    'stores', n_stores,
    'purchases', n_purchases,
    'purchase_items', n_items,
    'payments', n_payments
  );
end;
$$;

revoke all on function public.claim_unowned_data() from public;
grant execute on function public.claim_unowned_data() to authenticated;

-- ---------------------------------------------------------------------------
-- Rollback notes (manual; do not run unless intentional):
--   drop function public.claim_unowned_data();
--   drop function public.has_unowned_data();
--   drop triggers set_row_owner;
--   drop function public.set_row_owner();
--   alter table ... drop column user_id;
--   recreate global stores_name_lower_uidx if needed;
-- ---------------------------------------------------------------------------
