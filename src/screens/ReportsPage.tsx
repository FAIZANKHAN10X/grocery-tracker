"use client";

import Link from "next/link";
import {
  Group,
  Money,
  Page,
  PageHeader,
  SegmentedControl,
} from "@/components/ui";
import { ErrorState } from "@/components/layout/ErrorState";
import { ReportsDataSkeleton } from "@/components/skeletons";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import {
  DATE_RANGE_OPTIONS,
  DATE_RANGE_OPTIONS_LONG,
} from "@/constants/filters";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { useSessionState } from "@/hooks/useSessionState";
import { CACHE_STALE_MS, cacheKey } from "@/lib/session-cache";
import { getReportData } from "@/services";
import type { DateRangePreset } from "@/types";
import { formatCurrency } from "@/utils/format";

export function ReportsPage({
  initialData,
  initialRange = "month",
}: {
  initialData?: import("@/types").ReportData;
  initialRange?: DateRangePreset;
} = {}) {
  const { ready } = useAuth();
  const [range, setRange] = useSessionState<DateRangePreset>(
    "view:reports:range",
    initialRange,
  );
  const report = useAsync(() => getReportData({ range }), [range], {
    initialData: range === initialRange ? initialData : undefined,
    cacheKey: cacheKey("reports", range),
    staleMs: CACHE_STALE_MS.reports,
    enabled: ready,
  });

  const displayData = report.data;
  const isInitialLoading = !displayData && report.isLoading;
  const displayError = report.error && !displayData ? report.error : null;
  const rangeLabel =
    DATE_RANGE_OPTIONS_LONG.find((option) => option.value === range)?.label ??
    "This month";

  return (
    <Page>
      <PageHeader
        title="Reports"
        subtitle="Where your grocery money goes"
      />

      <SegmentedControl
        ariaLabel="Date range"
        className="mb-5"
        options={DATE_RANGE_OPTIONS}
        value={range}
        onChange={setRange}
      />

      {isInitialLoading ? <ReportsDataSkeleton /> : null}
      {displayError ? (
        <ErrorState message={displayError} onRetry={report.reload} />
      ) : null}
      {displayData ? (
        <div
          className={
            report.isRefreshing
              ? "opacity-70 transition-opacity duration-[var(--duration-base)] ease-[var(--ease-standard)] motion-reduce:transition-none"
              : undefined
          }
          aria-busy={report.isRefreshing || undefined}
        >
          <ReportView data={displayData} rangeLabel={rangeLabel} />
        </div>
      ) : null}
      {!displayData && !isInitialLoading && !displayError ? (
        <p className="rounded-[var(--radius-xl)] bg-surface px-4 py-6 text-sm text-ink-muted">
          No data yet. Add a few shopping trips to unlock insights.
        </p>
      ) : null}
    </Page>
  );
}

function ReportView({
  data,
  rangeLabel,
}: {
  data: import("@/types").ReportData;
  rangeLabel: string;
}) {
  const { summary, topStores, openPurchases } = data;
  const avgTrip =
    summary.purchaseCount > 0 ? summary.totalSpent / summary.purchaseCount : 0;
  const maxStoreSpend = topStores.reduce(
    (max, row) => Math.max(max, row.totalSpent),
    0,
  );

  const mix = [
    { label: "Paid", count: summary.paidCount, color: "bg-success" },
    { label: "Partial", count: summary.partialCount, color: "bg-warning/50" },
    { label: "Credit", count: summary.creditCount, color: "bg-warning" },
  ];
  const mixTotal = mix.reduce((total, row) => total + row.count, 0);

  return (
    <>
      <section className="mb-5">
        <div className="px-1">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
            Spent · {rangeLabel}
          </p>
          <Money
            amount={summary.totalSpent}
            className="mt-1 block text-[clamp(2.25rem,11vw,3.25rem)] text-ink"
          />
          <p className="mt-1.5 text-[15px] text-ink-muted">
            {summary.purchaseCount}{" "}
            {summary.purchaseCount === 1 ? "trip" : "trips"} in this period
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-3 divide-x divide-line rounded-[var(--radius-xl)] bg-surface py-3 max-[374px]:grid-cols-1 max-[374px]:divide-x-0 max-[374px]:divide-y">
          <Metric label="Paid">
            <Money
              amount={summary.totalPaid}
              splitDecimals={false}
              className="text-[12px] font-semibold text-ink sm:text-[14px]"
            />
          </Metric>
          <Metric label="Owing now">
            <Money
              amount={summary.openBalances}
              splitDecimals={false}
              className="text-[12px] font-semibold text-warning sm:text-[14px]"
            />
          </Metric>
          <Metric label="Avg trip">
            <Money
              amount={avgTrip}
              splitDecimals={false}
              className="text-[12px] font-semibold text-ink sm:text-[14px]"
            />
          </Metric>
        </dl>
      </section>

      <Group label="Payment mix" bodyClassName="p-4">
        {mixTotal > 0 ? (
          <>
            <div
              aria-hidden
              className="flex h-2.5 overflow-hidden rounded-full bg-surface-sunken"
            >
              {mix.map((row) =>
                row.count > 0 ? (
                  <div
                    key={row.label}
                    className={`h-full ${row.color}`}
                    style={{
                      flexGrow: row.count,
                      flexBasis: 0,
                      minWidth: 5,
                    }}
                  />
                ) : null,
              )}
            </div>
            <ul className="mt-4 space-y-2.5">
              {mix.map((row) => {
                const pct =
                  mixTotal === 0 ? 0 : Math.round((row.count / mixTotal) * 100);
                return (
                  <li
                    key={row.label}
                    className="flex items-center gap-2.5 text-sm"
                  >
                    <span
                      aria-hidden
                      className={`size-2 shrink-0 rounded-full ${row.color}`}
                    />
                    <span className="flex-1 font-medium text-ink">
                      {row.label}
                    </span>
                    <span className="tabular-nums text-ink-muted">
                      {row.count}
                    </span>
                    <span className="w-10 text-right font-medium tabular-nums text-ink">
                      {pct}%
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-[12px] text-ink-muted">
              Share of {mixTotal} {mixTotal === 1 ? "trip" : "trips"}
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-muted">
            No trips in this period, so there is no payment mix to show.
          </p>
        )}
      </Group>

      <Group label="Top stores by spend">
        {topStores.length === 0 ? (
          <p className="px-4 py-6 text-sm text-ink-muted">
            No store-tagged trips in this period. Add a store when you log a
            purchase.
          </p>
        ) : (
          <ul className="grouped-list">
            {topStores.map((row, index) => (
              <li key={row.storeId} className="px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold tabular-nums text-brand-700"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-ink">
                      {row.storeName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {row.purchaseCount}{" "}
                      {row.purchaseCount === 1 ? "trip" : "trips"}
                      {row.totalCredit > 0
                        ? ` · ${formatCurrency(row.totalCredit)} owed`
                        : ""}
                    </p>
                  </div>
                  <Money
                    amount={row.totalSpent}
                    splitDecimals={false}
                    className="shrink-0 text-[14px] font-semibold text-ink"
                  />
                </div>
                <div
                  aria-hidden
                  className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-sunken"
                >
                  <div
                    className="h-full rounded-full bg-brand-600"
                    style={{
                      width: `${
                        maxStoreSpend > 0
                          ? Math.max(4, (row.totalSpent / maxStoreSpend) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Group>

      {openPurchases.length > 0 ? (
        <Group
          label="Open credit"
          action={
            <Link
              href="/ledger"
              className="-my-2.5 inline-flex min-h-11 items-center text-[13px] font-semibold text-brand-600"
            >
              Full ledger
            </Link>
          }
        >
          <ul className="grouped-list">
            {openPurchases.map((purchase) => (
              <PurchaseListItem
                key={purchase.id}
                purchase={purchase}
                variant="ledger"
                to={`/purchases/${purchase.id}`}
              />
            ))}
          </ul>
        </Group>
      ) : null}
    </>
  );
}

function Metric({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 px-2 py-3 first:pl-3.5 last:pr-3.5 max-[374px]:flex max-[374px]:items-baseline max-[374px]:justify-between max-[374px]:gap-3 max-[374px]:px-4 max-[374px]:py-2.5">
      <dt className="truncate text-[12px] font-medium text-ink-muted">
        {label}
      </dt>
      <dd className="mt-1 min-w-0 truncate max-[374px]:mt-0 max-[374px]:text-right">
        {children}
      </dd>
    </div>
  );
}
