"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { PurchasesDataSkeleton } from "@/components/skeletons";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import {
  DATE_RANGE_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from "@/constants/filters";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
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
  const [range, setRange] = useState<DateRangePreset>(initialRange);
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  // Reset pagination when server-side filters change (intentional).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- page reset on filter change
    setPage(0);
  }, [range, status, search]);

  const purchasesPage = useAsync(
    () => getPurchasesPage({ range, status, search: search.trim() || undefined }, { page, pageSize: PURCHASE_PAGE_SIZE }),
    [range, status, page, search],
    {
      isEmpty: (data) => data.items.length === 0,
      initialData:
        range === initialRange && status === initialStatus && !search
          ? initialData
          : undefined,
      enabled: ready,
    },
  );

  // Dataset-level search is now database-backed (search_purchases RPC)
  const filtered = purchasesPage.data?.items ?? [];

  const hasActiveFilters =
    range !== "all" || status !== "all" || search.trim().length > 0;

  const pageData = purchasesPage.data;
  const totalCount = pageData?.count ?? null;
  const hasMore = pageData?.hasMore ?? false;
  const canPrev = page > 0;
  const canNext = hasMore;

  return (
    <Page>
      <PageHeader
        title="Purchases"
        subtitle="Shopping trips you’ve logged"
      />

      <div className="mb-3 space-y-2">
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

      <Section>
        <AsyncContent
          state={purchasesPage}
          loadingLabel="Loading purchases…"
          loadingFallback={<PurchasesDataSkeleton />}
          emptyTitle={
            hasActiveFilters ? "No trips match" : "No purchases yet"
          }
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
                <Card padding="none" className="overflow-hidden">
                  <ul className="divide-y divide-line">
                    {filtered.map((purchase) => (
                      <PurchaseListItem
                        key={purchase.id}
                        purchase={purchase}
                        to={`/purchases/${purchase.id}`}
                      />
                    ))}
                  </ul>
                </Card>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-muted">
                    {totalCount != null ? (
                      <>{Math.min((page + 1) * PURCHASE_PAGE_SIZE, totalCount)} of {totalCount} · </>
                    ) : null}
                    Page {page + 1} · {PURCHASE_PAGE_SIZE}/page
                  </span>
                  <div className="flex gap-1">
                    <Button size="sm" variant="secondary" disabled={!canPrev} onClick={() => setPage((p) => Math.max(0, p - 1))}>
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
