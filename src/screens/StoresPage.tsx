"use client";

import { Search, Store as StoreIcon } from "lucide-react";
import {
  Card,
  Input,
  Page,
  PageHeader,
  Section,
} from "@/components/ui";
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
import { initials } from "@/utils/string";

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
    <Page>
      <PageHeader
        title="Stores"
        subtitle="Places you’ve bought from"
      />

      <div className="mb-4">
        <Input
          name="search"
          placeholder="Search stores"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search stores"
          startAdornment={<Search aria-hidden />}
        />
      </div>

      <Section>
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
                <FilteredEmpty
                  message={`No stores match “${search.trim()}”.`}
                />
              ) : (
                <EmptyState
                  title="No stores yet"
                  description="Add a store when you log your next shopping trip."
                  icon={<StoreIcon className="size-6" aria-hidden />}
                />
              )
            ) : (
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {filtered.map((store) => (
                    <li
                      key={store.id}
                      className="flex min-h-14 items-center gap-3 px-3 py-3 text-left sm:px-4"
                    >
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800"
                        aria-hidden
                      >
                        {initials(store.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {store.name}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {store.purchaseCount} trip
                          {store.purchaseCount === 1 ? "" : "s"}
                          {store.notes ? ` · ${store.notes}` : ""}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-ink-muted">Owe</p>
                        <p
                          className={`text-sm font-semibold ${
                            store.totalCredit > 0
                              ? "text-warning"
                              : "text-ink"
                          }`}
                        >
                          {formatCurrency(store.totalCredit)}
                        </p>
                      </div>
                    </li>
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
