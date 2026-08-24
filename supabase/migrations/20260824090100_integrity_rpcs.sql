-- Feature 7 / Migration D: Transactional write RPCs (data integrity).
-- Multi-step writes move from client orchestration into single-call SQL
-- transactions so money can never tear or drift. All functions are security
-- invoker: RLS ownership policies apply exactly as before, and inserts keep
-- picking their owner up from the set_row_owner trigger.
--
-- Rules enforced atomically here:
--   * A payment may never push sum(payments) past total_amount.
--   * Item edits may never pull total_amount below sum(payments).
--   * Settlement fields are always recomputed from live rows in the same
--     transaction that changes those rows.

-- ---------------------------------------------------------------------------
-- 1. Internal settlement helpers
-- ---------------------------------------------------------------------------

create or replace function public.resync_purchase_settlement(
  p_purchase_id uuid
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_total numeric(12, 2);
  v_paid numeric(12, 2);
begin
  select total_amount into v_total
    from public.purchases where id = p_purchase_id;

  select coalesce(sum(amount), 0) into v_paid
    from public.payments where purchase_id = p_purchase_id;

  update public.purchases
     set amount_paid = least(round(v_paid, 2), v_total),
         balance_remaining = greatest(round(v_total - least(v_paid, v_total), 2), 0)
   where id = p_purchase_id;
end;
$$;

create or replace function public.recompute_purchase_from_items(
  p_purchase_id uuid
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_total numeric(12, 2);
  v_paid numeric(12, 2);
begin
  select coalesce(sum(total_price), 0) into v_total
    from public.purchase_items where purchase_id = p_purchase_id;

  select coalesce(sum(amount), 0) into v_paid
    from public.payments where purchase_id = p_purchase_id;

  if round(v_total, 2) < round(v_paid, 2) then
    raise exception 'New total would fall below what you have already paid (%).',
      to_char(v_paid, 'FM990.00');
  end if;

  update public.purchases
     set total_amount = round(v_total, 2),
         amount_paid = round(v_paid, 2),
         balance_remaining = greatest(round(v_total - v_paid, 2), 0)
   where id = p_purchase_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Payments (insert / update / delete with in-transaction resync)
-- ---------------------------------------------------------------------------

create or replace function public.record_payment(
  p_purchase_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_note text default null
)
returns public.payments
language plpgsql
set search_path = public
as $$
declare
  v_total numeric(12, 2);
  v_paid numeric(12, 2);
  v_amount numeric(12, 2);
  v_row public.payments;
begin
  if p_amount is null or round(p_amount, 2) <= 0 then
    raise exception 'Payment amount must be greater than zero.';
  end if;
  v_amount := round(p_amount, 2);

  -- Lock the parent row: serializes concurrent saves so the balance check
  -- can never read a stale remaining value (the double-payment fix).
  select total_amount, amount_paid into v_total, v_paid
    from public.purchases
   where id = p_purchase_id
     for update;

  if not found then
    raise exception 'Purchase not found.';
  end if;

  if v_amount > round(v_total - v_paid, 2) then
    raise exception 'Payment exceeds remaining balance.';
  end if;

  insert into public.payments (purchase_id, amount, payment_date, note)
  values (
    p_purchase_id,
    v_amount,
    p_payment_date,
    nullif(trim(coalesce(p_note, '')), '')
  )
  returning * into v_row;

  perform public.resync_purchase_settlement(p_purchase_id);

  return v_row;
end;
$$;

create or replace function public.update_payment_fields(
  p_id uuid,
  p_amount numeric,          -- null = leave unchanged
  p_payment_date date,       -- null = leave unchanged
  p_note text,               -- new value when p_clear_note is false
  p_clear_note boolean       -- true = set note to null
)
returns public.payments
language plpgsql
set search_path = public
as $$
declare
  v_existing public.payments;
  v_total numeric(12, 2);
  v_next numeric(12, 2);
  v_others numeric(12, 2);
  v_row public.payments;
begin
  select * into v_existing
    from public.payments where id = p_id for update;

  if not found then
    raise exception 'Payment not found.';
  end if;

  select total_amount into v_total
    from public.purchases
   where id = v_existing.purchase_id
     for update;

  if not found then
    raise exception 'Purchase not found.';
  end if;

  v_next := coalesce(round(p_amount, 2), v_existing.amount);
  if v_next <= 0 then
    raise exception 'Payment amount must be greater than zero.';
  end if;

  select coalesce(sum(amount), 0) into v_others
    from public.payments
   where purchase_id = v_existing.purchase_id
     and id <> p_id;

  if v_others + v_next > round(v_total, 2) then
    raise exception 'Payments cannot exceed the purchase total.';
  end if;

  update public.payments
     set amount = v_next,
         payment_date = coalesce(p_payment_date, v_existing.payment_date),
         note = case when p_clear_note then null
                     else coalesce(nullif(trim(p_note), ''), v_existing.note)
                end
   where id = p_id
   returning * into v_row;

  perform public.resync_purchase_settlement(v_existing.purchase_id);

  return v_row;
end;
$$;

create or replace function public.delete_payment(p_id uuid)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_purchase_id uuid;
begin
  delete from public.payments
   where id = p_id
   returning purchase_id into v_purchase_id;

  if v_purchase_id is null then
    raise exception 'Payment not found.';
  end if;

  perform public.resync_purchase_settlement(v_purchase_id);

  return p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Purchases (atomic create; item replacement instead of torn writes)
-- ---------------------------------------------------------------------------

create or replace function public.create_purchase_with_items(
  p_store_id uuid,           -- null allowed (no store)
  p_purchase_date date,
  p_items jsonb,             -- [{name, quantity, unit_price, total_price}]
  p_initial_payment numeric, -- 0 when credit
  p_notes text               -- null allowed
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_purchase_id uuid;
  v_total numeric(12, 2);
  v_paid numeric(12, 2);
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one grocery item.';
  end if;

  select round(coalesce(sum((x.total_price)::numeric), 0), 2)
    into v_total
    from jsonb_to_recordset(p_items)
      as x(name text, quantity numeric, unit_price numeric, total_price numeric);

  if v_total <= 0 then
    raise exception 'Purchase total must be greater than zero.';
  end if;

  v_paid := least(round(coalesce(p_initial_payment, 0), 2), v_total);

  insert into public.purchases (
    store_id, purchase_date, total_amount, amount_paid, balance_remaining, notes
  ) values (
    p_store_id,
    p_purchase_date,
    v_total,
    v_paid,
    round(v_total - v_paid, 2),
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_purchase_id;

  insert into public.purchase_items (purchase_id, name, quantity, unit_price, total_price)
  select v_purchase_id, x.name, x.quantity, x.unit_price, x.total_price
    from jsonb_to_recordset(p_items)
      as x(name text, quantity numeric, unit_price numeric, total_price numeric);

  if v_paid > 0 then
    insert into public.payments (purchase_id, amount, payment_date, note)
    values (v_purchase_id, v_paid, p_purchase_date, 'Initial payment');
  end if;

  return v_purchase_id;
end;
$$;

create or replace function public.replace_purchase_items(
  p_purchase_id uuid,
  p_items jsonb
)
returns void
language plpgsql
set search_path = public
as $$
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one grocery item.';
  end if;

  -- Lock parent first so the paid-sum check races nothing.
  perform 1 from public.purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'Purchase not found.';
  end if;

  delete from public.purchase_items where purchase_id = p_purchase_id;

  insert into public.purchase_items (purchase_id, name, quantity, unit_price, total_price)
  select p_purchase_id, x.name, x.quantity, x.unit_price, x.total_price
    from jsonb_to_recordset(p_items)
      as x(name text, quantity numeric, unit_price numeric, total_price numeric);

  perform public.recompute_purchase_from_items(p_purchase_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Standalone item helpers (transactional; totals always recomputed)
-- ---------------------------------------------------------------------------

create or replace function public.add_purchase_item(
  p_purchase_id uuid,
  p_name text,
  p_quantity numeric,
  p_unit_price numeric,
  p_total_price numeric
)
returns public.purchase_items
language plpgsql
set search_path = public
as $$
declare
  v_row public.purchase_items;
begin
  perform 1 from public.purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'Purchase not found.';
  end if;

  insert into public.purchase_items (purchase_id, name, quantity, unit_price, total_price)
  values (p_purchase_id, p_name, p_quantity, p_unit_price, p_total_price)
  returning * into v_row;

  perform public.recompute_purchase_from_items(p_purchase_id);

  return v_row;
end;
$$;

create or replace function public.update_purchase_item(
  p_item_id uuid,
  p_name text,
  p_quantity numeric,
  p_unit_price numeric,
  p_total_price numeric
)
returns public.purchase_items
language plpgsql
set search_path = public
as $$
declare
  v_purchase_id uuid;
  v_row public.purchase_items;
begin
  select purchase_id into v_purchase_id
    from public.purchase_items where id = p_item_id;

  if v_purchase_id is null then
    raise exception 'Item not found.';
  end if;

  perform 1 from public.purchases where id = v_purchase_id for update;

  update public.purchase_items
     set name = p_name, quantity = p_quantity,
         unit_price = p_unit_price, total_price = p_total_price
   where id = p_item_id
   returning * into v_row;

  perform public.recompute_purchase_from_items(v_purchase_id);

  return v_row;
end;
$$;

create or replace function public.delete_purchase_item(p_item_id uuid)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_purchase_id uuid;
begin
  delete from public.purchase_items
   where id = p_item_id
   returning purchase_id into v_purchase_id;

  if v_purchase_id is null then
    raise exception 'Item not found.';
  end if;

  perform public.recompute_purchase_from_items(v_purchase_id);

  return p_item_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Privileges — authenticated only (EXECUTE is public by default)
-- ---------------------------------------------------------------------------

revoke all on function public.resync_purchase_settlement(uuid) from public, anon;
revoke all on function public.recompute_purchase_from_items(uuid) from public, anon;
revoke all on function public.record_payment(uuid, numeric, date, text) from public, anon;
revoke all on function public.update_payment_fields(uuid, numeric, date, text, boolean) from public, anon;
revoke all on function public.delete_payment(uuid) from public, anon;
revoke all on function public.create_purchase_with_items(uuid, date, jsonb, numeric, text) from public, anon;
revoke all on function public.replace_purchase_items(uuid, jsonb) from public, anon;
revoke all on function public.add_purchase_item(uuid, text, numeric, numeric, numeric) from public, anon;
revoke all on function public.update_purchase_item(uuid, text, numeric, numeric, numeric) from public, anon;
revoke all on function public.delete_purchase_item(uuid) from public, anon;

grant execute on function public.record_payment(uuid, numeric, date, text) to authenticated;
grant execute on function public.update_payment_fields(uuid, numeric, date, text, boolean) to authenticated;
grant execute on function public.delete_payment(uuid) to authenticated;
grant execute on function public.create_purchase_with_items(uuid, date, jsonb, numeric, text) to authenticated;
grant execute on function public.replace_purchase_items(uuid, jsonb) to authenticated;
grant execute on function public.add_purchase_item(uuid, text, numeric, numeric, numeric) to authenticated;
grant execute on function public.update_purchase_item(uuid, text, numeric, numeric, numeric) to authenticated;
grant execute on function public.delete_purchase_item(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Rollback notes (manual): drop the ten functions listed above; the app's
-- pre-RPC service layer remains recoverable from git history.
-- ---------------------------------------------------------------------------
