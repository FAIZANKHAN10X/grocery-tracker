"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import {
  DATE_RANGE_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from "@/constants/filters";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getPurchases } from "@/services";
import type { DateRangePreset, StatusFilter } from "@/types";

export function PurchasesPage() {
  useDocumentTitle("Purchases");
  const router = useRouter();
  const [range, setRange] = useState<DateRangePreset>("month");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  const purchases = useAsync(
    () => getPurchases({ range, status }),
    [range, status],
    { isEmpty: (data) => data.length === 0 },
  );

  const filtered = useMemo(() => {
    const list = purchases.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.items.some((i) => i.name.toLowerCase().includes(q)) ||
        p.storeName?.toLowerCase().includes(q) ||
        p.notes?.toLowerCase().includes(q),
    );
  }, [purchases.data, search]);

  const hasActiveFilters =
    range !== "all" || status !== "all" || search.trim().length > 0;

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
          state={purchases}
          loadingLabel="Loading purchases…"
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
            )
          }
        </AsyncContent>
      </Section>
    </Page>
  );
}
