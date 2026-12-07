"use client";

import Link from "next/link";
import {
  Card,
  Page,
  PageHeader,
  Section,
  SegmentedControl,
  StatCard,
} from "@/components/ui";
import { ErrorState } from "@/components/layout/ErrorState";
import { ReportsDataSkeleton } from "@/components/skeletons";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import { DATE_RANGE_OPTIONS } from "@/constants/filters";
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

  return (
    <Page>
      <PageHeader
        title="Reports"
        subtitle="Where your grocery money goes"
      />

      <SegmentedControl
        ariaLabel="Date range"
        className="mb-4"
        options={DATE_RANGE_OPTIONS}
        value={range}
        onChange={setRange}
      />

      {isInitialLoading ? <ReportsDataSkeleton /> : null}
      {displayError ? <ErrorState message={displayError} onRetry={report.reload} /> : null}
      {displayData ? (
        <div
          className={report.isRefreshing ? "opacity-70 transition-opacity" : undefined}
          aria-busy={report.isRefreshing || undefined}
        >
          <Section>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <StatCard
                label="Spent"
                value={formatCurrency(displayData.summary.totalSpent)}
                tone="brand"
                hint={`${displayData.summary.purchaseCount} trips`}
              />
              <StatCard
                label="Paid"
                value={formatCurrency(displayData.summary.totalPaid)}
                tone="success"
              />
              <StatCard
                label="Still owing"
                value={formatCurrency(displayData.summary.openBalances)}
                tone="warning"
                hint="All open credit"
              />
              <StatCard
                label="Avg trip"
                value={
                  displayData.summary.purchaseCount > 0
                    ? formatCurrency(displayData.summary.totalSpent / displayData.summary.purchaseCount)
                    : formatCurrency(0)
                }
              />
            </div>
          </Section>

          <Section title="Payment mix">
            <Card className="space-y-3 text-left">
              <StatusRow
                label="Paid"
                count={displayData.summary.paidCount}
                total={displayData.summary.purchaseCount}
                color="bg-success"
              />
              <StatusRow
                label="Partial"
                count={displayData.summary.partialCount}
                total={displayData.summary.purchaseCount}
                color="bg-warning"
              />
              <StatusRow
                label="Credit"
                count={displayData.summary.creditCount}
                total={displayData.summary.purchaseCount}
                color="bg-danger"
              />
            </Card>
          </Section>

          <Section title="Top stores by spend">
            {displayData.topStores.length === 0 ? (
              <Card>
                <p className="text-sm text-ink-muted">
                  No store-tagged trips in this period. Add a store when you log a purchase.
                </p>
              </Card>
            ) : (
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {displayData.topStores.map((row, index) => (
                    <li key={row.storeId} className="flex items-center gap-3 px-3 py-3 text-left sm:px-4">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-800">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{row.storeName}</p>
                        <p className="text-xs text-ink-muted">
                          {row.purchaseCount} trip{row.purchaseCount === 1 ? "" : "s"}
                          {row.totalCredit > 0 ? ` · owe ${formatCurrency(row.totalCredit)}` : ""}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold text-ink">{formatCurrency(row.totalSpent)}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </Section>

          {displayData.openPurchases.length > 0 ? (
            <Section
              title="Open credit"
              action={
                <Link href="/ledger" className="text-xs font-semibold text-brand-700">
                  Full ledger
                </Link>
              }
            >
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {displayData.openPurchases.map((p) => (
                    <PurchaseListItem key={p.id} purchase={p} variant="ledger" to={`/purchases/${p.id}`} />
                  ))}
                </ul>
              </Card>
            </Section>
          ) : null}
        </div>
      ) : null}
      {!displayData && !isInitialLoading && !displayError ? (
        <Card>
          <p className="text-sm text-ink-muted">No data yet. Add a few shopping trips to unlock insights.</p>
        </Card>
      ) : null}
    </Page>
  );
}

function StatusRow({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const pct = total === 0 ? 0 : Math.round((count / total) * 100);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="text-ink-muted">
          {count} · {pct}%
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface-sunken"
        role="meter"
        aria-label={`${label} share`}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full ${color} transition-[width]`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
