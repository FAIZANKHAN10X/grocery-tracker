-- Feature 8 / Migration E: Bulk-clear open balances from the credit ledger.
-- One transactional RPC for "pay off these N trips": locks each purchase,
-- skips anything already settled (stale selections never fail the batch),
-- inserts a full-balance payment per trip, and resyncs settlement — all
-- atomically. RLS applies per-row (security invoker), same as migration D.

create or replace function public.settle_purchases(
  p_purchase_ids uuid[],
  p_payment_date date
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
  v_remaining numeric(12, 2);
  v_cleared int := 0;
  v_skipped int := 0;
  v_total numeric(12, 2) := 0;
begin
  if p_purchase_ids is null or cardinality(p_purchase_ids) = 0 then
    raise exception 'Select at least one trip to clear.';
  end if;

  foreach v_id in array p_purchase_ids loop
    select balance_remaining into v_remaining
      from public.purchases
     where id = v_id
       for update;

    -- Not found (RLS-hidden / deleted) or already settled: skip, don't fail.
    if not found or round(v_remaining, 2) <= 0 then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    insert into public.payments (purchase_id, amount, payment_date, note)
    values (v_id, round(v_remaining, 2), p_payment_date, 'Bulk clear');

    perform public.resync_purchase_settlement(v_id);

    v_cleared := v_cleared + 1;
    v_total := v_total + round(v_remaining, 2);
  end loop;

  return jsonb_build_object(
    'cleared', v_cleared,
    'skipped', v_skipped,
    'total', round(v_total, 2)
  );
end;
$$;

revoke all on function public.settle_purchases(uuid[], date) from public, anon;
grant execute on function public.settle_purchases(uuid[], date) to authenticated;

-- ---------------------------------------------------------------------------
-- Rollback notes (manual): drop function public.settle_purchases(uuid[], date);
-- ---------------------------------------------------------------------------
