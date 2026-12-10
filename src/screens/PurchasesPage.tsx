"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { PurchasesDataSkeleton } from "@/components/skeletons";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import {
  DATE_RANGE_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from "@/constants/filters";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useSessionState } from "@/hooks/useSessionState";
import { CACHE_STALE_MS, cacheKey } from "@/lib/session-cache";
import { groupByDate } from "@/utils/date-groups";
import { formatCurrency } from "@/utils/format";
import {
  getPurchasesPage,
  PURCHASE_PAGE_SIZE,
  type PaginatedPurchases,
} from "@/services";
import type { DateRangePreset, StatusFilter } from "@/types";

export function PurchasesPage({
  initialData,
  initialRange = "month",
  initialStatus = "all",
}: {
  initialData?: PaginatedPurchases;
  initialRange?: DateRangePreset;
  initialStatus?: StatusFilter;
} = {}) {
  const router = useRouter();
  const { ready } = useAuth();
  // Filters and paging survive a tab switch for this session. Search is
  // debounced so typing does not issue one request per keystroke.
  const [range, setRange] = useSessionState<DateRangePreset>(
    "view:purchases:range",
    initialRange,
  );
  const [status, setStatus] = useSessionState<StatusFilter>(
    "view:purchases:status",
    initialStatus,
  );
  const [search, setSearch] = useSessionState("view:purchases:search", "");
  const debouncedSearch = useDebouncedValue(search, 275);
  const query = debouncedSearch.trim();

  // A stored page belongs to one filter combination. When any filter changes,
  // the page is treated as 0 in the same render instead of fetching the old
  // page and then resetting. The page number is written only when the user
  // actually pages, so this needs no effect.
  const filterKey = JSON.stringify([range, status, query]);
  const [paging, setPaging] = useSessionState(
    "view:purchases:paging",
    { filterKey: JSON.stringify([initialRange, initialStatus, ""]), page: 0 },
  );
  const currentPage = paging.filterKey === filterKey ? paging.page : 0;
  const goToPage = (page: number) => setPaging({ filterKey, page });

  const purchasesPage = useAsync(
    () =>
      getPurchasesPage(
        { range, status, search: query || undefined },
        { page: currentPage, pageSize: PURCHASE_PAGE_SIZE },
      ),
    [range, status, currentPage, query],
    {
      isEmpty: (data) => data.items.length === 0,
      initialData:
        currentPage === 0 &&
        range === initialRange &&
        status === initialStatus &&
        query.length === 0
          ? initialData
          : undefined,
      cacheKey: cacheKey(
        "purchases",
        range,
        status,
        query || undefined,
        currentPage,
      ),
      staleMs: CACHE_STALE_MS.purchases,
      enabled: ready,
    },
  );

  // Dataset-level search is now database-backed (search_purchases RPC)
  const filtered = purchasesPage.data?.items ?? [];
  const dateGroups = groupByDate(
    filtered,
    (purchase) => purchase.date,
    (purchase) => purchase.totalAmount,
  );

  const hasActiveFilters =
    range !== "all" || status !== "all" || search.trim().length > 0;

  const pageData = purchasesPage.data;
  const totalCount = pageData?.count ?? null;
  const hasMore = pageData?.hasMore ?? false;
  const canPrev = currentPage > 0;
  const canNext = hasMore;

  return (
    <Page className="velto-page">
      <PageHeader
        title="Purchases"
        subtitle="Shopping trips you’ve logged"
        action={
          <Link href="/purchases/new" className="velto-cta tap inline-flex min-h-11 items-center px-3.5 text-xs font-bold sm:px-5 sm:text-sm">
            Add purchase
          </Link>
        }
      />

      <div className="velto-split">
        <div className="velto-filter space-y-2.5">
          <h2 className="velto-filter-title">Find a purchase</h2>
          <Input
            name="search"
            placeholder="Search items, store, notes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search purchases"
            startAdornment={<Search aria-hidden />}
          />
          <SegmentedControl
            ariaLabel="Date range"
            options={DATE_RANGE_OPTIONS}
            value={range}
            onChange={setRange}
          />
          <SegmentedControl
            ariaLabel="Status filter"
            options={STATUS_FILTER_OPTIONS}
            value={status}
            onChange={setStatus}
          />
        </div>

        <div>
          <AsyncContent
            state={purchasesPage}
            loadingLabel="Loading purchases…"
            loadingFallback={<PurchasesDataSkeleton />}
            emptyTitle={hasActiveFilters ? "No trips match" : "No purchases yet"}
            emptyDescription={
              hasActiveFilters
                ? "Try a different week, status, or search."
                : "Add a shopping trip with your grocery items to start tracking."
            }
            emptyActionLabel={hasActiveFilters ? undefined : "New purchase"}
            onEmptyAction={
              hasActiveFilters ? undefined : () => router.push("/purchases/new")
            }
          >
            {() =>
              filtered.length === 0 ? (
                <FilteredEmpty message={`No trips match “${search.trim()}”.`} />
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
                        <span className="shrink-0 text-[12px] font-medium tabular-nums text-ink-muted">
                          {formatCurrency(group.total)}
                        </span>
                      </div>
                      <div>
                        <ul className="velto-history-list">
                          {group.items.map((purchase) => (
                            <PurchaseListItem
                              key={purchase.id}
                              purchase={purchase}
                              to={`/purchases/${purchase.id}`}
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
                            (currentPage + 1) * PURCHASE_PAGE_SIZE,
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
                        disabled={!canPrev}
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
