-- Phase 3: Database-backed search + PostgreSQL aggregation
-- Minimal, SECURITY INVOKER RPCs that respect RLS (user_id = auth.uid()).
-- No pg_trgm / FTS infrastructure — plain ILIKE is sufficient at personal scale (<5k rows).

-- ---------------------------------------------------------------------------
-- 1. Store totals — replaces loadStoreTotals() full scan + JS Map
-- ---------------------------------------------------------------------------
create or replace function public.get_store_totals()
returns table (
  store_id uuid,
  total_spent numeric,
  total_paid numeric,
  total_credit numeric,
  purchase_count bigint
)
language sql
security invoker
set search_path = public
stable
as $$
  select
    p.store_id,
    sum(p.total_amount)::numeric(12,2) as total_spent,
    sum(p.amount_paid)::numeric(12,2) as total_paid,
    sum(p.balance_remaining)::numeric(12,2) as total_credit,
    count(*)::bigint as purchase_count
  from public.purchases p
  where p.user_id = auth.uid()
    and p.store_id is not null
  group by p.store_id;
$$;

revoke all on function public.get_store_totals() from public, anon;
grant execute on function public.get_store_totals() to authenticated;

comment on function public.get_store_totals() is 'Aggregated per-store spend for the authenticated user (replaces client-side loadStoreTotals).';

-- ---------------------------------------------------------------------------
-- 2. Ledger summary — replaces fetchPurchasesForRange + JS buildSummary
--    Returns in-range totals and status counts. Open total is all-time, so
--    caller still derives it from open set or separate sum; this RPC covers
--    the range-bound portion.
-- ---------------------------------------------------------------------------
create or replace function public.get_ledger_summary(p_start date, p_end date)
returns jsonb
language plpgsql
security invoker
set search_path = public
stable
as $$
declare
  v_total_spent numeric(12,2);
  v_total_paid numeric(12,2);
  v_purchase_count bigint;
  v_paid_count bigint;
  v_partial_count bigint;
  v_credit_count bigint;
begin
  select
    coalesce(sum(total_amount),0)::numeric(12,2),
    coalesce(sum(amount_paid),0)::numeric(12,2),
    count(*)::bigint,
    count(*) filter (where balance_remaining = 0 and amount_paid > 0)::bigint,
    count(*) filter (where balance_remaining > 0 and amount_paid > 0)::bigint,
    count(*) filter (where amount_paid = 0)::bigint
  into v_total_spent, v_total_paid, v_purchase_count, v_paid_count, v_partial_count, v_credit_count
  from public.purchases
  where user_id = auth.uid()
    and (p_start is null or purchase_date >= p_start)
    and (p_end is null or purchase_date <= p_end);

  return jsonb_build_object(
    'totalSpent', v_total_spent,
    'totalPaid', v_total_paid,
    'purchaseCount', v_purchase_count,
    'paidCount', v_paid_count,
    'partialCount', v_partial_count,
    'creditCount', v_credit_count
  );
end;
$$;

revoke all on function public.get_ledger_summary(date, date) from public, anon;
grant execute on function public.get_ledger_summary(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Dataset-level purchases search — cross-table ILIKE via EXISTS
--    Purchases notes + store name + item names (covers purchase label).
--    Pagination + filtered count are DB-side, so hasMore/count are correct.
-- ---------------------------------------------------------------------------
create or replace function public.search_purchases(
  p_search text,
  p_store_id uuid,
  p_start date,
  p_end date,
  p_status text,
  p_open_only boolean,
  p_page int,
  p_page_size int
)
returns jsonb
language plpgsql
security invoker
set search_path = public
stable
as $$
declare
  v_q text := nullif(trim(coalesce(p_search,'')), '');
  v_pattern text;
  v_offset int := greatest(coalesce(p_page,0),0) * greatest(coalesce(p_page_size,20),1);
  v_limit int := greatest(coalesce(p_page_size,20),1);
  v_total bigint;
  v_ids uuid[];
begin
  if v_q is not null then
    v_pattern := '%' || lower(v_q) || '%';
  end if;

  -- Filtered count (for pagination)
  select count(*) into v_total
  from public.purchases p
  left join public.stores s on s.id = p.store_id
  where p.user_id = auth.uid()
    and (p_store_id is null or p.store_id = p_store_id)
    and (not coalesce(p_open_only,false) or p.balance_remaining > 0)
    and (
      p_status is null or p_status = 'all' or
      (p_status = 'paid' and p.balance_remaining = 0) or
      (p_status = 'credit' and p.amount_paid = 0) or
      (p_status = 'partial' and p.balance_remaining > 0 and p.amount_paid > 0)
    )
    and (p_start is null or p.purchase_date >= p_start)
    and (p_end is null or p.purchase_date <= p_end)
    and (
      v_pattern is null or
      lower(coalesce(p.notes,'')) like v_pattern or
      lower(coalesce(s.name,'')) like v_pattern or
      exists (select 1 from public.purchase_items pi where pi.purchase_id = p.id and lower(pi.name) like v_pattern)
    );

  -- Paginated ids in deterministic order (mirrors PostgREST ordering)
  select array_agg(id order by
    case when coalesce(p_open_only,false) then balance_remaining end desc,
    purchase_date desc, created_at desc)
  into v_ids
  from (
    select p.id, p.balance_remaining, p.purchase_date, p.created_at
    from public.purchases p
    left join public.stores s on s.id = p.store_id
    where p.user_id = auth.uid()
      and (p_store_id is null or p.store_id = p_store_id)
      and (not coalesce(p_open_only,false) or p.balance_remaining > 0)
      and (
        p_status is null or p_status = 'all' or
        (p_status = 'paid' and p.balance_remaining = 0) or
        (p_status = 'credit' and p.amount_paid = 0) or
        (p_status = 'partial' and p.balance_remaining > 0 and p.amount_paid > 0)
      )
      and (p_start is null or p.purchase_date >= p_start)
      and (p_end is null or p.purchase_date <= p_end)
      and (
        v_pattern is null or
        lower(coalesce(p.notes,'')) like v_pattern or
        lower(coalesce(s.name,'')) like v_pattern or
        exists (select 1 from public.purchase_items pi where pi.purchase_id = p.id and lower(pi.name) like v_pattern)
      )
    order by
      case when coalesce(p_open_only,false) then balance_remaining end desc,
      purchase_date desc, created_at desc
    limit v_limit offset v_offset
  ) sub;

  return jsonb_build_object('ids', coalesce(to_jsonb(v_ids), '[]'::jsonb), 'total', v_total);
end;
$$;

revoke all on function public.search_purchases(text, uuid, date, date, text, boolean, int, int) from public, anon;
grant execute on function public.search_purchases(text, uuid, date, date, text, boolean, int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Dataset-level payments search — note + store name + purchase label (via items)
-- ---------------------------------------------------------------------------
create or replace function public.search_payments(
  p_search text,
  p_store_id uuid,
  p_start date,
  p_end date,
  p_page int,
  p_page_size int
)
returns jsonb
language plpgsql
security invoker
set search_path = public
stable
as $$
declare
  v_q text := nullif(trim(coalesce(p_search,'')), '');
  v_pattern text;
  v_offset int := greatest(coalesce(p_page,0),0) * greatest(coalesce(p_page_size,20),1);
  v_limit int := greatest(coalesce(p_page_size,20),1);
  v_total bigint;
  v_ids uuid[];
begin
  if v_q is not null then
    v_pattern := '%' || lower(v_q) || '%';
  end if;

  select count(*) into v_total
  from public.payments pay
  left join public.purchases p on p.id = pay.purchase_id
  left join public.stores s on s.id = p.store_id
  where pay.user_id = auth.uid()
    and (p_store_id is null or p.store_id = p_store_id)
    and (p_start is null or pay.payment_date >= p_start)
    and (p_end is null or pay.payment_date <= p_end)
    and (
      v_pattern is null or
      lower(coalesce(pay.note,'')) like v_pattern or
      lower(coalesce(s.name,'')) like v_pattern or
      exists (select 1 from public.purchase_items pi where pi.purchase_id = p.id and lower(pi.name) like v_pattern)
    );

  select array_agg(id order by payment_date desc, created_at desc)
  into v_ids
  from (
    select pay.id, pay.payment_date, pay.created_at
    from public.payments pay
    left join public.purchases p on p.id = pay.purchase_id
    left join public.stores s on s.id = p.store_id
    where pay.user_id = auth.uid()
      and (p_store_id is null or p.store_id = p_store_id)
      and (p_start is null or pay.payment_date >= p_start)
      and (p_end is null or pay.payment_date <= p_end)
      and (
        v_pattern is null or
        lower(coalesce(pay.note,'')) like v_pattern or
        lower(coalesce(s.name,'')) like v_pattern or
        exists (select 1 from public.purchase_items pi where pi.purchase_id = p.id and lower(pi.name) like v_pattern)
      )
    order by pay.payment_date desc, pay.created_at desc
    limit v_limit offset v_offset
  ) sub;

  return jsonb_build_object('ids', coalesce(to_jsonb(v_ids), '[]'::jsonb), 'total', v_total);
end;
$$;

revoke all on function public.search_payments(text, uuid, date, date, int, int) from public, anon;
grant execute on function public.search_payments(text, uuid, date, date, int, int) to authenticated;
