"use client";

import { Search, Store as StoreIcon } from "lucide-react";
import { Input, Page, PageHeader, Monogram } from "@/components/ui";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import { FilteredEmpty } from "@/components/feedback/FilteredEmpty";
import { StoresDataSkeleton } from "@/components/skeletons";
import { EmptyState } from "@/components/layout/EmptyState";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useSessionState } from "@/hooks/useSessionState";
import { CACHE_STALE_MS, cacheKey } from "@/lib/session-cache";
import { getStores } from "@/services";
import type { Store } from "@/types";
import { formatCurrency } from "@/utils/format";

export function StoresPage({
  initialData,
}: {
  initialData?: Store[];
} = {}) {
  const { ready } = useAuth();
  const [search, setSearch] = useSessionState("view:stores:search", "");
  const debouncedSearch = useDebouncedValue(search, 275);
  const query = debouncedSearch.trim();

  const stores = useAsync(
    () => getStores(query ? { search: query } : {}),
    [query],
    {
      isEmpty: (data) => data.length === 0,
      initialData: query.length === 0 ? initialData : undefined,
      cacheKey: cacheKey("stores", query || undefined),
      staleMs: CACHE_STALE_MS.stores,
      enabled: ready,
    },
  );

  const filtered = stores.data ?? [];

  return (
    <Page className="velto-page">
      <PageHeader
        title="Stores"
        subtitle="Places you’ve bought from"
      />

      <div className="velto-split">
        <div className="velto-filter">
          <h2 className="velto-filter-title">Find a store</h2>
          <Input
            name="search"
            placeholder="Search stores"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search stores"
            startAdornment={<Search aria-hidden />}
          />
        </div>

        <div>
          <AsyncContent
            state={stores}
            loadingLabel="Loading stores…"
            loadingFallback={<StoresDataSkeleton />}
            emptyTitle="No stores yet"
            emptyDescription="Stores appear when you add a store name on a purchase."
          >
            {() =>
              filtered.length === 0 ? (
                search.trim() ? (
                  <FilteredEmpty message={`No stores match “${search.trim()}”.`} />
                ) : (
                  <EmptyState
                    title="No stores yet"
                    description="Add a store when you log your next shopping trip."
                    icon={<StoreIcon className="size-6" aria-hidden />}
                  />
                )
              ) : (
                <>
                  <div className="mb-2 flex items-center justify-between gap-2 px-1">
                    <h2 className="velto-section-title">
                      All stores
                    </h2>
                    <span className="text-[12px] font-medium text-ink-muted">
                      {filtered.length}{" "}
                      {filtered.length === 1 ? "store" : "stores"}
                    </span>
                  </div>
                  <div>
                    <ul className="velto-history-list">
                      {filtered.map((store) => {
                        const owes = store.totalCredit > 0;
                        return (
                          <li
                            key={store.id}
                            className="velto-row flex items-center gap-3 py-3 text-left"
                          >
                            <Monogram name={store.name} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[15px] font-medium text-ink">
                                {store.name}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-ink-muted">
                                {store.purchaseCount}{" "}
                                {store.purchaseCount === 1 ? "trip" : "trips"} ·{" "}
                                {formatCurrency(store.totalSpent)} spent
                                {store.notes ? ` · ${store.notes}` : ""}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p
                                className={`text-[13px] font-semibold tabular-nums ${
                                  owes ? "text-warning" : "text-success"
                                }`}
                              >
                                {owes
                                  ? formatCurrency(store.totalCredit)
                                  : "Settled"}
                              </p>
                              <p className="mt-0.5 text-[11px] text-ink-muted">
                                {owes ? "owed" : "paid in full"}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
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
