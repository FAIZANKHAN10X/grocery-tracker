-- Feature 6 / Migration C: Self-disabling claim guard.
-- claim_unowned_data() is a one-time migration tool. Once any row is owned,
-- refuse further claims so a second Google account can never adopt data.
-- has_unowned_data() stays truthful for UI prompts.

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

  if exists (select 1 from public.stores where user_id is not null)
     or exists (select 1 from public.purchases where user_id is not null)
     or exists (select 1 from public.purchase_items where user_id is not null)
     or exists (select 1 from public.payments where user_id is not null) then
    raise exception 'Data has already been claimed. Claiming is disabled.';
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
-- Rollback notes (manual): re-apply the original claim_unowned_data()
-- definition from migration 20260801180000_auth_ownership_columns.sql.
-- ---------------------------------------------------------------------------
