"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowRight, Plus } from "lucide-react";
import {
  Button,
  Group,
  Money,
  Page,
  ScreenHeader,
  SegmentedControl,
} from "@/components/ui";
import { ErrorState } from "@/components/layout/ErrorState";
import { HomeDataSkeleton } from "@/components/skeletons";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import { DATE_RANGE_OPTIONS_LONG } from "@/constants/filters";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useSessionState } from "@/hooks/useSessionState";
import { CACHE_STALE_MS, cacheKey } from "@/lib/session-cache";
import { getDashboardData } from "@/services";
import type { DateRangePreset } from "@/types";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function rangeLabel(range: DateRangePreset): string {
  return (
    DATE_RANGE_OPTIONS_LONG.find((option) => option.value === range)?.label ??
    "This month"
  );
}

export function DashboardPage({
  initialData,
  initialRange = "month",
}: {
  initialData?: import("@/types").DashboardData;
  initialRange?: DateRangePreset;
} = {}) {
  useDocumentTitle("Home");
  const router = useRouter();
  const { ready } = useAuth();
  const [range, setRange] = useSessionState<DateRangePreset>(
    "view:dashboard:range",
    initialRange,
  );

  const dashboard = useAsync(
    () => getDashboardData({ range }),
    [range],
    // Server data for the initial range seeds state and skips the duplicate
    // first fetch; later range changes and reload() still fetch.
    {
      initialData: range === initialRange ? initialData : undefined,
      cacheKey: cacheKey("dashboard", range),
      staleMs: CACHE_STALE_MS.dashboard,
      enabled: ready,
    },
  );

  const data = dashboard.data;
  const isInitialLoading = !data && dashboard.isLoading;
  const displayError = dashboard.error && !data ? dashboard.error : null;
  const owed = (data?.openTotal ?? 0) > 0;

  return (
    <Page>
      <ScreenHeader
        title={greeting()}
        subtitle="Your grocery spend and credit at a glance."
        signature={
          data
            ? {
                label: "Still owing",
                value: <Money amount={data.openTotal} />,
              }
            : undefined
        }
      />

      {isInitialLoading ? <HomeDataSkeleton /> : null}

      {displayError ? (
        <ErrorState message={displayError} onRetry={dashboard.reload} />
      ) : null}

      {data ? (
        <div
          className={
            dashboard.isRefreshing
              ? "opacity-70 transition-opacity duration-[var(--duration-base)] ease-[var(--ease-standard)] motion-reduce:transition-none"
              : undefined
          }
          aria-busy={dashboard.isRefreshing || undefined}
        >
          {/* Lead: live all-time balance, not the period filter. */}
          <section className="mb-6">
            <div className="rounded-[var(--radius-xl)] bg-surface p-5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={`size-2 rounded-full ${
                    owed ? "bg-warning" : "bg-success"
                  }`}
                />
                <p className="text-[13px] font-semibold uppercase tracking-wide text-ink-muted">
                  {owed ? "Still owing" : "All settled"}
                </p>
              </div>

              <Money
                amount={data.openTotal}
                className={`mt-2.5 block text-[clamp(2.125rem,10.5vw,3.25rem)] ${
                  owed ? "text-warning" : "text-success"
                }`}
              />

              <p className="mt-2 text-[15px] leading-snug text-ink-muted">
                {data.openCount === 0
                  ? "Nothing on credit right now."
                  : `Across ${data.openCount} open ${
                      data.openCount === 1 ? "trip" : "trips"
                    }.`}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={() => router.push("/purchases/new")}>
                  <Plus className="size-4" aria-hidden />
                  Add purchase
                </Button>
                {owed ? (
                  <Button
                    variant="secondary"
                    onClick={() => router.push("/ledger")}
                  >
                    Open ledger
                  </Button>
                ) : null}
              </div>
            </div>
          </section>

          {/* Period scoped activity. */}
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <h2 className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
              Activity
            </h2>
            <span className="text-[12px] font-medium text-ink-subtle">
              {rangeLabel(range)}
            </span>
          </div>

          <SegmentedControl
            ariaLabel="Activity period"
            className="mb-3"
            options={DATE_RANGE_OPTIONS_LONG}
            value={range}
            onChange={setRange}
          />

          <div className="mb-6 overflow-hidden rounded-[var(--radius-xl)] bg-surface">
            <dl className="grid grid-cols-3 divide-x divide-line max-[374px]:grid-cols-1 max-[374px]:divide-x-0 max-[374px]:divide-y">
              <Metric label="Spent">
                <Money amount={data.summary.totalSpent} splitDecimals={false} />
              </Metric>
              <Metric label="Paid">
                <Money amount={data.summary.totalPaid} splitDecimals={false} />
              </Metric>
              <Metric label="Trips">
                <span className="money-display">{data.summary.purchaseCount}</span>
              </Metric>
            </dl>
          </div>

          {data.needsAttention.length > 0 ? (
            <Group
              label="Needs attention"
              action={
                <Link
                  href="/ledger"
                  className="-my-2.5 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-brand-600"
                >
                  Ledger <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            >
              <ul className="grouped-list">
                {data.needsAttention.map((item) => (
                  <PurchaseListItem
                    key={item.id}
                    purchase={item}
                    variant="ledger"
                    to={`/purchases/${item.id}`}
                  />
                ))}
              </ul>
            </Group>
          ) : null}

          <Group
            label="Recent trips"
            action={
              <Link
                href="/purchases"
                className="-my-2.5 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-brand-600"
              >
                All <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          >
            {data.recentPurchases.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-[15px] font-semibold text-ink">
                  No trips in this period
                </p>
                <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed text-ink-muted">
                  Log a shopping trip to start tracking spend and credit.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => router.push("/purchases/new")}
                >
                  Add purchase
                </Button>
              </div>
            ) : (
              <ul className="grouped-list">
                {data.recentPurchases.map((item) => (
                  <PurchaseListItem
                    key={item.id}
                    purchase={item}
                    to={`/purchases/${item.id}`}
                  />
                ))}
              </ul>
            )}
          </Group>
        </div>
      ) : null}
    </Page>
  );
}

function Metric({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 px-2 py-3.5 first:pl-3.5 last:pr-3.5 max-[374px]:flex max-[374px]:items-baseline max-[374px]:justify-between max-[374px]:gap-3 max-[374px]:px-4 max-[374px]:py-3">
      <dt className="truncate text-[12px] font-medium text-ink-muted">
        {label}
      </dt>
      <dd className="mt-1 min-w-0 truncate text-[12px] font-semibold text-ink max-[374px]:mt-0 sm:text-[15px]">
        {children}
      </dd>
    </div>
  );
}
