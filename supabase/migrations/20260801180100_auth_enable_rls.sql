-- Feature 3 / Migration B: Enable RLS + ownership policies.
-- Apply ONLY after:
--   1) Migration A has been applied
--   2) You have signed in with Google
--   3) You have claimed unowned legacy data (Assign Data) — or confirmed no unowned rows remain
-- Enabling RLS before claim would hide rows with null user_id from normal table access.

-- ---------------------------------------------------------------------------
-- 1. Enable RLS
-- ---------------------------------------------------------------------------

alter table public.stores enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.payments enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Policies — own rows only (authenticated)
-- ---------------------------------------------------------------------------

-- stores
drop policy if exists stores_select_own on public.stores;
drop policy if exists stores_insert_own on public.stores;
drop policy if exists stores_update_own on public.stores;
drop policy if exists stores_delete_own on public.stores;

create policy stores_select_own on public.stores
  for select to authenticated
  using (user_id = auth.uid());

create policy stores_insert_own on public.stores
  for insert to authenticated
  with check (user_id = auth.uid());

create policy stores_update_own on public.stores
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy stores_delete_own on public.stores
  for delete to authenticated
  using (user_id = auth.uid());

-- purchases
drop policy if exists purchases_select_own on public.purchases;
drop policy if exists purchases_insert_own on public.purchases;
drop policy if exists purchases_update_own on public.purchases;
drop policy if exists purchases_delete_own on public.purchases;

create policy purchases_select_own on public.purchases
  for select to authenticated
  using (user_id = auth.uid());

create policy purchases_insert_own on public.purchases
  for insert to authenticated
  with check (user_id = auth.uid());

create policy purchases_update_own on public.purchases
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy purchases_delete_own on public.purchases
  for delete to authenticated
  using (user_id = auth.uid());

-- purchase_items
drop policy if exists purchase_items_select_own on public.purchase_items;
drop policy if exists purchase_items_insert_own on public.purchase_items;
drop policy if exists purchase_items_update_own on public.purchase_items;
drop policy if exists purchase_items_delete_own on public.purchase_items;

create policy purchase_items_select_own on public.purchase_items
  for select to authenticated
  using (user_id = auth.uid());

create policy purchase_items_insert_own on public.purchase_items
  for insert to authenticated
  with check (user_id = auth.uid());

create policy purchase_items_update_own on public.purchase_items
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy purchase_items_delete_own on public.purchase_items
  for delete to authenticated
  using (user_id = auth.uid());

-- payments
drop policy if exists payments_select_own on public.payments;
drop policy if exists payments_insert_own on public.payments;
drop policy if exists payments_update_own on public.payments;
drop policy if exists payments_delete_own on public.payments;

create policy payments_select_own on public.payments
  for select to authenticated
  using (user_id = auth.uid());

create policy payments_insert_own on public.payments
  for insert to authenticated
  with check (user_id = auth.uid());

create policy payments_update_own on public.payments
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy payments_delete_own on public.payments
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Rollback notes (manual):
--   drop all *_own policies;
--   alter table ... disable row level security;
-- ---------------------------------------------------------------------------
