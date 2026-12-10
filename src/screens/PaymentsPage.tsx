"use client";

import { Search } from "lucide-react";
import {
  Button,
  Input,
  Page,
  PageHeader,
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
import { groupByDate } from "@/utils/date-groups";
import { formatCurrency } from "@/utils/format";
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
  const dateGroups = groupByDate(
    filtered,
    (payment) => payment.date,
    (payment) => payment.amount,
  );

  const pageData = paymentsPage.data;
  const totalCount = pageData?.count ?? null;
  const hasMore = pageData?.hasMore ?? false;
  const canNext = hasMore;

  return (
    <Page className="velto-page">
      <PageHeader
        title="Payments"
        subtitle="Money you’ve put toward grocery credit"
      />

      <div className="velto-split">
        <div className="velto-filter space-y-2.5">
          <h2 className="velto-filter-title">Find a payment</h2>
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

        <div>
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
                  {dateGroups.map((group) => (
                    <section key={group.key} className="mb-4 last:mb-0">
                      <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
                        <h2 className="text-[15px] font-semibold tracking-tight text-ink">
                          {group.label}
                          {group.meta ? (
                            <span className="ml-1.5 font-normal text-ink-muted">
                              {group.meta}
                            </span>
                          ) : null}
                        </h2>
                        <span className="shrink-0 text-[12px] font-medium tabular-nums text-success">
                          −{formatCurrency(group.total)}
                        </span>
                      </div>
                      <div>
                        <ul className="velto-history-list">
                          {group.items.map((pay) => (
                            <PaymentListItem
                              key={pay.id}
                              payment={pay}
                              showDate={false}
                            />
                          ))}
                        </ul>
                      </div>
                    </section>
                  ))}

                  <div className="mt-4 flex items-center justify-between gap-3 px-1">
                    <span className="text-[12px] leading-snug text-ink-muted">
                      {totalCount != null ? (
                        <>
                          {Math.min(
                            (currentPage + 1) * PAYMENT_PAGE_SIZE,
                            totalCount,
                          )}{" "}
                          of {totalCount}
                        </>
                      ) : (
                        <>Page {currentPage + 1}</>
                      )}
                    </span>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="min-h-11"
                        disabled={currentPage === 0}
                        onClick={() => goToPage(Math.max(0, currentPage - 1))}
                      >
                        Prev
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="min-h-11"
                        disabled={!canNext}
                        onClick={() => goToPage(currentPage + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </>
              )
            }
          </AsyncContent>
        </div>
      </div>
    </Page>
  );
}
