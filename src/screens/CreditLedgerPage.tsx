"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, Page, PageHeader, Section, SegmentedControl } from "@/components/ui";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import { DATE_RANGE_OPTIONS } from "@/constants/filters";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getPurchases } from "@/services";
import type { DateRangePreset } from "@/types";
import { formatCurrency } from "@/utils/format";

export function CreditLedgerPage() {
  useDocumentTitle("Credit ledger");
  const router = useRouter();
  const [range, setRange] = useState<DateRangePreset>("all");

  // Only open balances (remaining > 0). Paid trips drop off automatically.
  const purchases = useAsync(
    () => getPurchases({ range, openOnly: true }),
    [range],
    { isEmpty: (data) => data.length === 0 },
  );

  const totalOwing =
    purchases.data?.reduce((sum, p) => sum + p.balanceRemaining, 0) ?? 0;

  return (
    <Page>
      <PageHeader
        title="Credit ledger"
        subtitle="Trips you still owe money on"
      />

      <SegmentedControl
        ariaLabel="Date range"
        className="mb-3"
        options={DATE_RANGE_OPTIONS}
        value={range}
        onChange={setRange}
      />

      {purchases.data && purchases.data.length > 0 ? (
        <p className="mb-3 rounded-[var(--radius-md)] border border-amber-200 bg-amber-50/60 px-3 py-2 text-sm text-ink">
          Still owing{" "}
          <span className="font-semibold text-warning">
            {formatCurrency(totalOwing)}
          </span>
        </p>
      ) : null}

      <Section>
        <AsyncContent
          state={purchases}
          loadingLabel="Loading ledger…"
          emptyTitle="You’re all clear"
          emptyDescription="No open credit right now. Paid trips leave this list automatically."
          emptyActionLabel="View purchases"
          onEmptyAction={() => router.push("/purchases")}
        >
          {(items) => (
            <Card padding="none" className="overflow-hidden">
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <PurchaseListItem
                    key={item.id}
                    purchase={item}
                    variant="ledger"
                    to={`/purchases/${item.id}`}
                  />
                ))}
              </ul>
            </Card>
          )}
        </AsyncContent>
      </Section>
    </Page>
  );
}
