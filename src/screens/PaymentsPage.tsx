"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Button,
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
import { getPaymentsPage, PAYMENT_PAGE_SIZE } from "@/services";
import type { DateRangePreset } from "@/types";

export function PaymentsPage() {
  useDocumentTitle("Payments");
  const [range, setRange] = useState<DateRangePreset>("month");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- page reset on filter change
    setPage(0);
  }, [range]);

  const paymentsPage = useAsync(
    () => getPaymentsPage({ range }, { page, pageSize: PAYMENT_PAGE_SIZE }),
    [range, page],
    {
      isEmpty: (data) => data.items.length === 0,
    },
  );

  const filtered = useMemo(() => {
    const list = paymentsPage.data?.items ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.purchaseLabel.toLowerCase().includes(q) ||
        p.storeName?.toLowerCase().includes(q) ||
        p.note?.toLowerCase().includes(q),
    );
  }, [paymentsPage.data, search]);

  const pageData = paymentsPage.data;
  const totalCount = pageData?.count ?? null;
  const hasMore = pageData?.hasMore ?? false;
  const isSearching = search.trim().length > 0;
  const canNext = isSearching ? filtered.length === PAYMENT_PAGE_SIZE && hasMore : hasMore;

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
          state={paymentsPage}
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
              <>
                <Card padding="none" className="overflow-hidden">
                  <ul className="divide-y divide-line">
                    {filtered.map((pay) => (
                      <PaymentListItem key={pay.id} payment={pay} />
                    ))}
                  </ul>
                </Card>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-muted">
                    {!isSearching && totalCount != null ? <>{Math.min((page + 1) * PAYMENT_PAGE_SIZE, totalCount)} of {totalCount} · </> : null}
                    Page {page + 1} · {PAYMENT_PAGE_SIZE}/page
                    {isSearching ? <span> · filtered</span> : null}
                  </span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                      Previous
                    </Button>
                    <Button size="sm" variant="secondary" disabled={!canNext} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )
          }
        </AsyncContent>
      </Section>
    </Page>
  );
}
