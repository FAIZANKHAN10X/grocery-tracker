-- ===========================================================================
-- Phase 3 OPTIONAL database proposals
--
-- STATUS: NOT A MIGRATION. NOT APPLIED. Requires explicit approval.
--
-- This file is a review artifact. It is safe to read, copy and test in a
-- disposable database. It must not be applied to production as part of the
-- Phase 3 code review.
--
-- Contents
--   1. get_open_balance_summary()          — one row for Home/Reports
--   2. get_store_totals_for_store(uuid)    — one store instead of all stores
--   3. get_range_store_spend(date, date, int)
--   4. get_store_totals_page(int, int)     — response-cap-safe store totals
--   5. search_purchases / search_payments  — corrective id tie-breakers
--   6. purchase_search_view / payment_search_view — one-request search
--   7. get_ledger_open_snapshot(...)       — optional single-snapshot ledger
--   8. Index candidates                    — COMMENTED OUT, no plan evidence
--
-- Dependencies
--   Tables: public.purchases, public.payments, public.purchase_items,
--           public.stores.
--   Columns: purchases(id, user_id, store_id, purchase_date, total_amount,
--           amount_paid, balance_remaining, receipt_number, notes, created_at,
--           updated_at); payments(id, user_id, purchase_id, amount,
--           payment_date, note, created_at, updated_at); purchase_items(id,
--           purchase_id, name); stores(id, user_id, name, notes, created_at,
--           updated_at).
--   Existing functions used: auth.uid(), get_ledger_summary(date, date),
--           get_store_totals(), search_purchases(...), search_payments(...).
--   PostgreSQL 15+ for `security_invoker = true` on views (available on
--           Supabase). Functions use `security invoker`, not definer.
--
-- Privileges
--   PostgreSQL grants EXECUTE on new functions to PUBLIC by default, which
--   includes anon and authenticated through their role membership. Every
--   function below therefore starts with
--       revoke all on function ... from public, anon;
--   followed by an explicit authenticated-only grant. Views are likewise
--   revoked from PUBLIC/anon and granted SELECT only to authenticated.
--   No service-role grants and no `security definer` are used.
--
-- Monetary precision
--   All money columns are PostgreSQL `numeric`; every aggregate is cast to
--   `numeric(12,2)` so one rupee/cent rounding rule matches `roundMoney` in
--   the client. Counts are `bigint`. This is the same precision already used
--   by `get_store_totals()` and `get_ledger_summary()`.
--
-- Apply order
--   Review and approve first. Apply in the numbered order in a disposable
--   project, run the checks in docs/verification/PRERELEASE-CHECKLIST.md,
--   then apply to production. Never apply the commented index section without
--   `explain (analyze, buffers)` evidence.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. Open-balance summary
--
-- Evidence
--   Home and Reports currently read every open trip as
--   `(id, balance_remaining)` to compute the all-time outstanding total and
--   open count in JS. The ledger needs those ids for dataset-wide selection,
--   but Home/Reports do not.
--
--   Replacing that projection with one aggregate row removes O(open trips)
--   transferred rows from two of the three screens.
--
-- Security
--   `security invoker` + explicit `user_id = auth.uid()`; matches
--   `get_ledger_summary` and respects RLS.
--
-- Compatibility
--   Purely additive. Callers can keep the row projection as a fallback.
--
-- Expected gain
--   Home/Reports: 1 row instead of N open rows. Ledger keeps the row
--   projection because selection needs the ids.
-- ---------------------------------------------------------------------------
create or replace function public.get_open_balance_summary()
returns table (
  total_owing numeric(12,2),
  open_count bigint
)
language sql
security invoker
set search_path = public
stable
as $$
  select
    coalesce(sum(p.balance_remaining), 0)::numeric(12,2) as total_owing,
    count(*)::bigint as open_count
  from public.purchases p
  where p.user_id = auth.uid()
    and p.balance_remaining > 0;
$$;

revoke all on function public.get_open_balance_summary() from public, anon;
grant execute on function public.get_open_balance_summary() to authenticated;

comment on function public.get_open_balance_summary() is
  'All-time outstanding balance and open-trip count for the authenticated user.';

-- Rollback:
-- drop function if exists public.get_open_balance_summary();


-- ---------------------------------------------------------------------------
-- 2. Per-store totals
--
-- Evidence
--   `getStoreById` / `getStoreDetail` currently call `get_store_totals()`,
--   which aggregates every store for the user, then picks one row from the
--   Map. That is wasted DB work proportional to the number of stores.
--
-- Security
--   `security invoker` + `user_id = auth.uid()` + explicit store id.
--
-- Compatibility
--   Additive. Keep `get_store_totals()` for the stores list.
--
-- Expected gain
--   Store detail: aggregate over one store instead of all stores.
-- ---------------------------------------------------------------------------
create or replace function public.get_store_totals_for_store(p_store_id uuid)
returns table (
  store_id uuid,
  total_spent numeric(12,2),
  total_paid numeric(12,2),
  total_credit numeric(12,2),
  purchase_count bigint
)
language sql
security invoker
set search_path = public
stable
as $$
  select
    p.store_id,
    coalesce(sum(p.total_amount), 0)::numeric(12,2) as total_spent,
    coalesce(sum(p.amount_paid), 0)::numeric(12,2) as total_paid,
    coalesce(sum(p.balance_remaining), 0)::numeric(12,2) as total_credit,
    count(*)::bigint as purchase_count
  from public.purchases p
  where p.user_id = auth.uid()
    and p.store_id = p_store_id
  group by p.store_id;
$$;

revoke all on function public.get_store_totals_for_store(uuid) from public, anon;
grant execute on function public.get_store_totals_for_store(uuid) to authenticated;

comment on function public.get_store_totals_for_store(uuid) is
  'Aggregated spend for one store owned by the authenticated user.';

-- Rollback:
-- drop function if exists public.get_store_totals_for_store(uuid);


-- ---------------------------------------------------------------------------
-- 3. Range store-spend ranking
--
-- Evidence
--   Reports fetches `(store_id, total_amount, balance_remaining, stores(name))`
--   for every purchase in the selected window, groups in JS and keeps the top
--   5. The grouping is correct but transfers one row per purchase.
--
--   This RPC returns at most `p_limit` rows and performs the same SUM /
--   GROUP BY / ORDER BY in PostgreSQL. Rounding is numeric(12,2), matching
--   `roundMoney` for 2-decimal currency.
--
-- Security
--   `security invoker` + `user_id = auth.uid()`.
--
-- Compatibility
--   Additive. The JS grouping helper remains the fallback.
--
-- Expected gain
--   Reports: 5 rows instead of one row per purchase in range.
-- ---------------------------------------------------------------------------
create or replace function public.get_range_store_spend(
  p_start date,
  p_end date,
  p_limit int default 5
)
returns table (
  store_id uuid,
  store_name text,
  total_spent numeric(12,2),
  total_credit numeric(12,2),
  purchase_count bigint
)
language sql
security invoker
set search_path = public
stable
as $$
  select
    p.store_id,
    coalesce(s.name, 'Unknown') as store_name,
    coalesce(sum(p.total_amount), 0)::numeric(12,2) as total_spent,
    coalesce(sum(p.balance_remaining), 0)::numeric(12,2) as total_credit,
    count(*)::bigint as purchase_count
  from public.purchases p
  left join public.stores s on s.id = p.store_id
  where p.user_id = auth.uid()
    and p.store_id is not null
    and (p_start is null or p.purchase_date >= p_start)
    and (p_end is null or p.purchase_date <= p_end)
  group by p.store_id, s.name
  order by total_spent desc, p.store_id asc
  limit greatest(coalesce(p_limit, 5), 1);
$$;

revoke all on function public.get_range_store_spend(date, date, int) from public, anon;
grant execute on function public.get_range_store_spend(date, date, int) to authenticated;

comment on function public.get_range_store_spend(date, date, int) is
  'Top stores by spend for a date window, for the authenticated user.';

-- Rollback:
-- drop function if exists public.get_range_store_spend(date, date, int);


-- ---------------------------------------------------------------------------
-- 4. Paginated store totals
--
-- Evidence
--   `get_store_totals()` returns one row per store. PostgREST still caps a
--   response at `db-max-rows` (1000 by default), so an account with more than
--   1000 stores can silently lose rows. The client currently detects a
--   possibly-truncated response and falls back to a paginated purchases scan;
--   this RPC would remove that full scan.
--
-- Contract
--   `total_count` is the full number of grouped stores, repeated on every
--   row via `count(*) over ()`. The caller pages with `p_offset += rows.length`
--   until it has collected `total_count` rows. Rows are ordered by `store_id`
--   (unique), so pages cannot overlap.
--
-- Security
--   `security invoker` + `user_id = auth.uid()`.
--
-- Compatibility
--   Additive. `get_store_totals()` stays for small accounts and old clients.
--
-- Expected gain
--   At most 1000 rows per request, no full purchases scan, deterministic pages.
-- ---------------------------------------------------------------------------
create or replace function public.get_store_totals_page(
  p_limit int default 1000,
  p_offset int default 0
)
returns table (
  store_id uuid,
  total_spent numeric(12,2),
  total_paid numeric(12,2),
  total_credit numeric(12,2),
  purchase_count bigint,
  total_count bigint
)
language sql
security invoker
set search_path = public
stable
as $$
  with grouped as (
    select
      p.store_id,
      coalesce(sum(p.total_amount), 0)::numeric(12,2) as total_spent,
      coalesce(sum(p.amount_paid), 0)::numeric(12,2) as total_paid,
      coalesce(sum(p.balance_remaining), 0)::numeric(12,2) as total_credit,
      count(*)::bigint as purchase_count
    from public.purchases p
    where p.user_id = auth.uid()
      and p.store_id is not null
    group by p.store_id
  )
  select
    g.store_id,
    g.total_spent,
    g.total_paid,
    g.total_credit,
    g.purchase_count,
    (count(*) over ())::bigint as total_count
  from grouped g
  order by g.store_id asc
  limit greatest(coalesce(p_limit, 1000), 1)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.get_store_totals_page(int, int) from public, anon;
grant execute on function public.get_store_totals_page(int, int) to authenticated;

comment on function public.get_store_totals_page(int, int) is
  'Paginated per-store spend totals for the authenticated user.';

-- Rollback:
-- drop function if exists public.get_store_totals_page(int, int);


-- ---------------------------------------------------------------------------
-- 5. Corrective search RPCs — deterministic id tie-breakers
--
-- Evidence
--   The committed migration `20260903000000_phase3_search_aggregation.sql`
--   orders search results by purchase_date/created_at (or payment_date/
--   created_at) only. Those columns are not unique. Offset pagination over a
--   non-unique order can return the same row on two pages or skip a row when
--   timestamps tie.
--
--   These replacements are identical except for the final `id asc` term in
--   both the count-page ordering and the `array_agg(... order by ...)`.
--
-- Compatibility
--   Same signature, same `jsonb` return type, same fields. `create or replace`
--   is safe after the original migration. The client's id-dedupe remains as a
--   second line of defence.
--
-- Security
--   `security invoker` + `user_id = auth.uid()`.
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
    purchase_date desc, created_at desc, id asc)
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
      purchase_date desc, created_at desc, id asc
    limit v_limit offset v_offset
  ) sub;

  return jsonb_build_object('ids', coalesce(to_jsonb(v_ids), '[]'::jsonb), 'total', v_total);
end;
$$;

revoke all on function public.search_purchases(text, uuid, date, date, text, boolean, int, int) from public, anon;
grant execute on function public.search_purchases(text, uuid, date, date, text, boolean, int, int) to authenticated;

comment on function public.search_purchases(text, uuid, date, date, text, boolean, int, int) is
  'Dataset-level purchase search with deterministic id ordering.';

-- Rollback: re-apply the original definition from
-- supabase/migrations/20260903000000_phase3_search_aggregation.sql.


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

  select array_agg(id order by payment_date desc, created_at desc, id asc)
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
    order by pay.payment_date desc, pay.created_at desc, pay.id asc
    limit v_limit offset v_offset
  ) sub;

  return jsonb_build_object('ids', coalesce(to_jsonb(v_ids), '[]'::jsonb), 'total', v_total);
end;
$$;

revoke all on function public.search_payments(text, uuid, date, date, int, int) from public, anon;
grant execute on function public.search_payments(text, uuid, date, date, int, int) to authenticated;

comment on function public.search_payments(text, uuid, date, date, int, int) is
  'Dataset-level payment search with deterministic id ordering.';

-- Rollback: re-apply the original definition from
-- supabase/migrations/20260903000000_phase3_search_aggregation.sql.


-- ---------------------------------------------------------------------------
-- 6. One-request search views
--
-- Evidence
--   Search currently costs two round-trips:
--     1. `search_purchases` / `search_payments` returns ids + total.
--     2. the client fetches those ids with `PURCHASE_SELECT_LITE` /
--        `PAYMENT_SELECT_WITH_PURCHASE`.
--
--   These views expose the same display shape as a single PostgREST resource,
--   including the embedded `purchase_items` / `stores` / `purchases` objects
--   the mappers already expect, plus a flattened `item_search_text` column for
--   ILIKE. A single request with `{ count: "exact" }` can then return the page
--   rows and the filtered total together.
--
-- Security
--   `with (security_invoker = true)` is required and is set explicitly. A
--   function-level `security invoker` does NOT apply to a view: without this
--   reloption a view runs with its owner's privileges (normally bypassing the
--   invoker's RLS). PostgreSQL 15+ (available on Supabase) supports it.
--   `user_id = auth.uid()` is kept explicit for clarity and defence in depth.
--   Revoke from PUBLIC/anon; grant SELECT only to authenticated.
--
-- Compatibility
--   Additive views. The RPC + fetch-by-ids path stays until callers migrate.
--   `purchase_items` and `stores` are JSONB, which maps to the same JS shape
--   as PostgREST embedded arrays/objects.
--
-- Expected gain
--   Search: 2 sequential requests -> 1 request, with the same exact total.
-- ---------------------------------------------------------------------------
create or replace view public.purchase_search_view
with (security_invoker = true)
as
select
  p.*,
  s.name as store_name,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object('id', pi.id, 'name', pi.name)
        order by pi.name
      )
      from public.purchase_items pi
      where pi.purchase_id = p.id
    ),
    '[]'::jsonb
  ) as purchase_items,
  case
    when s.id is null then null
    else jsonb_build_object('id', s.id, 'name', s.name)
  end as stores,
  coalesce(
    (
      select string_agg(pi.name, ' ' order by pi.name)
      from public.purchase_items pi
      where pi.purchase_id = p.id
    ),
    ''
  ) as item_search_text
from public.purchases p
left join public.stores s on s.id = p.store_id
where p.user_id = auth.uid();

revoke all on public.purchase_search_view from public, anon;
grant select on public.purchase_search_view to authenticated;

comment on view public.purchase_search_view is
  'One-request purchase search projection for the authenticated user.';

-- Rollback:
-- drop view if exists public.purchase_search_view;

create or replace view public.payment_search_view
with (security_invoker = true)
as
select
  pay.*,
  p.purchase_date as purchase_date,
  s.name as store_name,
  case
    when p.id is null then null
    else jsonb_build_object(
      'id', p.id,
      'store_id', p.store_id,
      'purchase_date', p.purchase_date,
      'total_amount', p.total_amount,
      'amount_paid', p.amount_paid,
      'balance_remaining', p.balance_remaining,
      'receipt_number', p.receipt_number,
      'notes', p.notes,
      'created_at', p.created_at,
      'updated_at', p.updated_at,
      'purchase_items', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object('id', pi.id, 'name', pi.name)
            order by pi.name
          )
          from public.purchase_items pi
          where pi.purchase_id = p.id
        ),
        '[]'::jsonb
      ),
      'stores', case
        when s.id is null then null
        else jsonb_build_object('id', s.id, 'name', s.name)
      end
    )
  end as purchases,
  coalesce(
    (
      select string_agg(pi.name, ' ' order by pi.name)
      from public.purchase_items pi
      where pi.purchase_id = p.id
    ),
    ''
  ) as item_search_text
from public.payments pay
left join public.purchases p on p.id = pay.purchase_id
left join public.stores s on s.id = p.store_id
where pay.user_id = auth.uid();

revoke all on public.payment_search_view from public, anon;
grant select on public.payment_search_view to authenticated;

comment on view public.payment_search_view is
  'One-request payment search projection for the authenticated user.';

-- Rollback:
-- drop view if exists public.payment_search_view;


-- ---------------------------------------------------------------------------
-- 7. Optional single-snapshot ledger read
--
-- Evidence
--   The current ledger client reads the complete open-balance set, then fetches
--   the requested page rows by id in a second statement. Both statements are
--   individually correct, and settlement re-reads authoritative balances under
--   `FOR UPDATE`, but the two reads are not one MVCC snapshot. A concurrent
--   payment can land between them. The UI already mitigates this by using the
--   balance snapshot for totals/selection and by re-checking balances at
--   settlement; this RPC would make the whole page read consistent as well.
--
-- Contract
--   Returns one JSONB object with the keys the ledger already uses:
--     page, pageSize, openCount, totalOwing, hasMore, balances, items
--   `items` uses the same shape as `PURCHASE_SELECT_LITE`, including
--   `purchase_items` and `stores` embeds. `balances` is the complete open set
--   for dataset-wide selection.
--
-- Security
--   `security invoker` + `user_id = auth.uid()`.
--
-- Compatibility
--   Additive. The existing two-step path remains the fallback.
--
-- Expected gain
--   One request and one statement snapshot for the whole ledger page. The
--   payload is still O(open count) because selection needs every open id.
-- ---------------------------------------------------------------------------
create or replace function public.get_ledger_open_snapshot(
  p_page int default 0,
  p_page_size int default 20,
  p_store_id uuid default null,
  p_start date default null,
  p_end date default null
)
returns jsonb
language sql
security invoker
set search_path = public
stable
as $$
with params as (
  select
    greatest(coalesce(p_page, 0), 0) as requested_page,
    least(greatest(coalesce(p_page_size, 20), 1), 100) as page_size
),
open as (
  select p.*
  from public.purchases p
  where p.user_id = auth.uid()
    and p.balance_remaining > 0
    and (p_store_id is null or p.store_id = p_store_id)
    and (p_start is null or p.purchase_date >= p_start)
    and (p_end is null or p.purchase_date <= p_end)
),
counted as (
  select
    count(*)::bigint as open_count,
    coalesce(sum(balance_remaining), 0)::numeric(12,2) as total_owing
  from open
),
resolved as (
  select
    least(
      params.requested_page,
      greatest(
        ceil(counted.open_count::numeric / params.page_size)::int - 1,
        0
      )
    ) as page,
    params.page_size,
    counted.open_count,
    counted.total_owing
  from params, counted
),
page_rows as (
  select o.*
  from open o, resolved r
  order by o.balance_remaining desc, o.id asc
  limit (select page_size from resolved)
  offset (select page * page_size from resolved)
)
select jsonb_build_object(
  'page', (select page from resolved),
  'pageSize', (select page_size from resolved),
  'openCount', (select open_count from resolved),
  'totalOwing', (select total_owing from resolved),
  'hasMore', (
    select r.page * r.page_size + (select count(*) from page_rows) < r.open_count
    from resolved r
  ),
  'balances', (
    select coalesce(
      jsonb_agg(
        jsonb_build_object('id', o.id, 'balanceRemaining', o.balance_remaining)
        order by o.balance_remaining desc, o.id asc
      ),
      '[]'::jsonb
    )
    from open o
  ),
  'items', (
    select coalesce(
      jsonb_agg(
        to_jsonb(pg) || jsonb_build_object(
          'purchase_items', coalesce(
            (
              select jsonb_agg(
                jsonb_build_object('id', pi.id, 'name', pi.name)
                order by pi.name
              )
              from public.purchase_items pi
              where pi.purchase_id = pg.id
            ),
            '[]'::jsonb
          ),
          'stores', case
            when s.id is null then null
            else jsonb_build_object('id', s.id, 'name', s.name)
          end
        )
        order by pg.balance_remaining desc, pg.id asc
      ),
      '[]'::jsonb
    )
    from page_rows pg
    left join public.stores s on s.id = pg.store_id
  )
);
$$;

revoke all on function public.get_ledger_open_snapshot(int, int, uuid, date, date) from public, anon;
grant execute on function public.get_ledger_open_snapshot(int, int, uuid, date, date) to authenticated;

comment on function public.get_ledger_open_snapshot(int, int, uuid, date, date) is
  'Consistent ledger page + complete open balances for the authenticated user.';

-- Rollback:
-- drop function if exists public.get_ledger_open_snapshot(int, int, uuid, date, date);


-- ---------------------------------------------------------------------------
-- 8. INDEX CANDIDATES — NOT EXECUTABLE IN THIS PROPOSAL
--
-- There is no query-plan evidence for these indexes yet. Do NOT uncomment or
-- apply them without `explain (analyze, buffers)` output from a representative
-- dataset showing a sequential scan or sort that an index would remove.
--
-- Existing indexes already lead with single columns (`purchase_date`,
-- `balance_remaining`, `store_id`, `payment_date`). A `user_id`-leading
-- composite may or may not help depending on row counts, selectivity and the
-- existing `purchases_open_balance_idx`. Speculative indexes add write cost,
-- storage and planner risk.
--
-- When evidence exists, create them with `concurrently` outside a transaction
-- and re-run the same plans before/after.
--
-- create index concurrently if not exists purchases_user_open_balance_idx
--   on public.purchases (user_id, balance_remaining desc, id)
--   where balance_remaining > 0;
--
-- create index concurrently if not exists purchases_user_date_idx
--   on public.purchases (user_id, purchase_date desc, created_at desc, id);
--
-- create index concurrently if not exists purchases_user_store_date_idx
--   on public.purchases (user_id, store_id, purchase_date desc, id);
--
-- create index concurrently if not exists payments_user_date_idx
--   on public.payments (user_id, payment_date desc, created_at desc, id);
--
-- create index concurrently if not exists payments_user_purchase_idx
--   on public.payments (user_id, purchase_id, payment_date, id);
--
-- Rollback (only after any of the above is actually applied):
-- drop index concurrently if exists public.purchases_user_open_balance_idx;
-- drop index concurrently if exists public.purchases_user_date_idx;
-- drop index concurrently if exists public.purchases_user_store_date_idx;
-- drop index concurrently if exists public.payments_user_date_idx;
-- drop index concurrently if exists public.payments_user_purchase_idx;
