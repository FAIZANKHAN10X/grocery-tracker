"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Card,
  Input,
  Page,
  PageHeader,
  Section,
  SegmentedControl,
} from "@/components/ui";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import { FilteredEmpty } from "@/components/feedback/FilteredEmpty";
import { PaymentListItem } from "@/components/lists/PaymentListItem";
import { DATE_RANGE_OPTIONS } from "@/constants/filters";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getPayments } from "@/services";
import type { DateRangePreset } from "@/types";

export function PaymentsPage() {
  useDocumentTitle("Payments");
  const [range, setRange] = useState<DateRangePreset>("month");
  const [search, setSearch] = useState("");

  const payments = useAsync(() => getPayments({ range }), [range], {
    isEmpty: (data) => data.length === 0,
  });

  const filtered = useMemo(() => {
    const list = payments.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.purchaseLabel.toLowerCase().includes(q) ||
        p.storeName?.toLowerCase().includes(q) ||
        p.note?.toLowerCase().includes(q),
    );
  }, [payments.data, search]);

  return (
    <Page>
      <PageHeader
        title="Payments"
        subtitle="Money you’ve put toward grocery credit"
      />

      <div className="mb-3 space-y-2">
        <Input
          name="search"
          placeholder="Search payments…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search payments"
          startAdornment={<Search aria-hidden />}
        />
        <SegmentedControl
          ariaLabel="Date range"
          options={DATE_RANGE_OPTIONS}
          value={range}
          onChange={setRange}
        />
      </div>

      <Section>
        <AsyncContent
          state={payments}
          loadingLabel="Loading payments…"
          emptyTitle="No payments in this range"
          emptyDescription="When you pay down a credit purchase, it shows up here."
        >
          {() =>
            filtered.length === 0 ? (
              <FilteredEmpty
                message={
                  search.trim()
                    ? `No payments match “${search.trim()}”.`
                    : "No payments in this range."
                }
              />
            ) : (
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {filtered.map((pay) => (
                    <PaymentListItem key={pay.id} payment={pay} />
                  ))}
                </ul>
              </Card>
            )
          }
        </AsyncContent>
      </Section>
    </Page>
  );
}
