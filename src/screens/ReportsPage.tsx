"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Card,
  Page,
  PageHeader,
  Section,
  SegmentedControl,
  StatCard,
} from "@/components/ui";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import { DATE_RANGE_OPTIONS } from "@/constants/filters";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getReportData } from "@/services";
import type { DateRangePreset } from "@/types";
import { formatCurrency } from "@/utils/format";

export function ReportsPage() {
  useDocumentTitle("Reports");
  const [range, setRange] = useState<DateRangePreset>("month");
  const report = useAsync(() => getReportData({ range }), [range]);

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

      <AsyncContent
        state={report}
        loadingLabel="Building report…"
        emptyTitle="No data yet"
        emptyDescription="Add a few shopping trips to unlock spending insights."
      >
        {(data) => (
          <>
            <Section>
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <StatCard
                  label="Spent"
                  value={formatCurrency(data.summary.totalSpent)}
                  tone="brand"
                  hint={`${data.summary.purchaseCount} trips`}
                />
                <StatCard
                  label="Paid"
                  value={formatCurrency(data.summary.totalPaid)}
                  tone="success"
                />
                <StatCard
                  label="Still owing"
                  value={formatCurrency(data.summary.openBalances)}
                  tone="warning"
                  hint="All open credit"
                />
                <StatCard
                  label="Avg trip"
                  value={
                    data.summary.purchaseCount > 0
                      ? formatCurrency(
                          data.summary.totalSpent / data.summary.purchaseCount,
                        )
                      : formatCurrency(0)
                  }
                />
              </div>
            </Section>

            <Section title="Payment mix">
              <Card className="space-y-3 text-left">
                <StatusRow
                  label="Paid"
                  count={data.summary.paidCount}
                  total={data.summary.purchaseCount}
                  color="bg-success"
                />
                <StatusRow
                  label="Partial"
                  count={data.summary.partialCount}
                  total={data.summary.purchaseCount}
                  color="bg-warning"
                />
                <StatusRow
                  label="Credit"
                  count={data.summary.creditCount}
                  total={data.summary.purchaseCount}
                  color="bg-danger"
                />
              </Card>
            </Section>

            <Section title="Top stores by spend">
              {data.topStores.length === 0 ? (
                <Card>
                  <p className="text-sm text-ink-muted">
                    No store-tagged trips in this period. Add a store when you
                    log a purchase.
                  </p>
                </Card>
              ) : (
                <Card padding="none" className="overflow-hidden">
                  <ul className="divide-y divide-line">
                    {data.topStores.map((row, index) => (
                      <li
                        key={row.storeId}
                        className="flex items-center gap-3 px-3 py-3 text-left sm:px-4"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-800">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">
                            {row.storeName}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {row.purchaseCount} trip
                            {row.purchaseCount === 1 ? "" : "s"}
                            {row.totalCredit > 0
                              ? ` · owe ${formatCurrency(row.totalCredit)}`
                              : ""}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-ink">
                          {formatCurrency(row.totalSpent)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </Section>

            {data.openPurchases.length > 0 ? (
              <Section
                title="Open credit"
                action={
                  <Link
                    href="/ledger"
                    className="text-xs font-semibold text-brand-700"
                  >
                    Full ledger
                  </Link>
                }
              >
                <Card padding="none" className="overflow-hidden">
                  <ul className="divide-y divide-line">
                    {data.openPurchases.map((p) => (
                      <PurchaseListItem
                        key={p.id}
                        purchase={p}
                        variant="ledger"
                        to={`/purchases/${p.id}`}
                      />
                    ))}
                  </ul>
                </Card>
              </Section>
            ) : null}
          </>
        )}
      </AsyncContent>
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
