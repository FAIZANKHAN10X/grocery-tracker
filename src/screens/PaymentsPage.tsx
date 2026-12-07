"use client";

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
import { PaymentsDataSkeleton } from "@/components/skeletons";
import { PaymentListItem } from "@/components/lists/PaymentListItem";
import { DATE_RANGE_OPTIONS } from "@/constants/filters";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useSessionState } from "@/hooks/useSessionState";
import { CACHE_STALE_MS, cacheKey } from "@/lib/session-cache";
import {
  getPaymentsPage,
  PAYMENT_PAGE_SIZE,
  type PaginatedPayments,
} from "@/services";
import type { DateRangePreset } from "@/types";

export function PaymentsPage({
  initialData,
  initialRange = "month",
}: {
  initialData?: PaginatedPayments;
  initialRange?: DateRangePreset;
} = {}) {
  const { ready } = useAuth();
  const [range, setRange] = useSessionState<DateRangePreset>(
    "view:payments:range",
    initialRange,
  );
  const [search, setSearch] = useSessionState("view:payments:search", "");
  const debouncedSearch = useDebouncedValue(search, 275);
  const query = debouncedSearch.trim();

  // See PurchasesPage: a stored page belongs to one filter combination and is
  // treated as 0 as soon as the filters change, without an effect.
  const filterKey = JSON.stringify([range, query]);
  const [paging, setPaging] = useSessionState(
    "view:payments:paging",
    { filterKey: JSON.stringify([initialRange, ""]), page: 0 },
  );
  const currentPage = paging.filterKey === filterKey ? paging.page : 0;
  const goToPage = (page: number) => setPaging({ filterKey, page });

  const paymentsPage = useAsync(
    () =>
      getPaymentsPage(
        { range, search: query || undefined },
        { page: currentPage, pageSize: PAYMENT_PAGE_SIZE },
      ),
    [range, currentPage, query],
    {
      isEmpty: (data) => data.items.length === 0,
      initialData:
        currentPage === 0 && range === initialRange && query.length === 0
          ? initialData
          : undefined,
      cacheKey: cacheKey("payments", range, query || undefined, currentPage),
      staleMs: CACHE_STALE_MS.payments,
      enabled: ready,
    },
  );

  const filtered = paymentsPage.data?.items ?? [];

  const pageData = paymentsPage.data;
  const totalCount = pageData?.count ?? null;
  const hasMore = pageData?.hasMore ?? false;
  const canNext = hasMore;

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
          loadingFallback={<PaymentsDataSkeleton />}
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
                    {totalCount != null ? <>{Math.min((currentPage + 1) * PAYMENT_PAGE_SIZE, totalCount)} of {totalCount} · </> : null}
                    Page {currentPage + 1} · {PAYMENT_PAGE_SIZE}/page
                  </span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="secondary" disabled={currentPage === 0} onClick={() => goToPage(Math.max(0, currentPage - 1))}>
                      Previous
                    </Button>
                    <Button size="sm" variant="secondary" disabled={!canNext} onClick={() => goToPage(currentPage + 1)}>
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
