"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, Plus } from "lucide-react";
import { Money, Page, SegmentedControl } from "@/components/ui";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomePurchaseRow } from "@/components/home/HomePurchaseRow";
import { ErrorState } from "@/components/layout/ErrorState";
import { HomeDataSkeleton } from "@/components/skeletons";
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

export function DashboardPage({
  initialData,
  initialRange = "month",
}: {
  initialData?: import("@/types").DashboardData;
  initialRange?: DateRangePreset;
} = {}) {
  useDocumentTitle("Home");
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
    <Page className="home-page">
      <HomeHeader title={greeting()} />

      {isInitialLoading ? <HomeDataSkeleton /> : null}
      {displayError ? (
        <ErrorState message={displayError} onRetry={dashboard.reload} />
      ) : null}

      {data ? (
        <div
          className={`home-grid${dashboard.isRefreshing ? " home-refreshing" : ""}`}
          aria-busy={dashboard.isRefreshing || undefined}
        >
          <div className="home-overview">
            <section className="home-balance" aria-labelledby="home-balance-title">
              <div className="home-balance-heading">
                <h2 id="home-balance-title">
                  {owed ? "Still owing" : <><Check size={15} strokeWidth={1.8} aria-hidden /> All settled</>}
                </h2>
                <span className="home-balance-tag">All time</span>
              </div>
              <Money amount={data.openTotal} className="home-balance-value" />
              <p className="home-balance-note">
                {data.openCount === 0
                  ? "Nothing on credit right now."
                  : `Across ${data.openCount} open ${data.openCount === 1 ? "trip" : "trips"}.`}
              </p>
              <div className="home-balance-actions">
                <Link href="/purchases/new" prefetch={false} className="home-action home-action-primary">
                  <Plus size={17} strokeWidth={1.7} aria-hidden />
                  Add purchase
                </Link>
                {owed ? (
                  <Link href="/ledger" prefetch={false} className="home-action home-action-secondary">
                    Open ledger
                    <ArrowUpRight size={16} strokeWidth={1.6} aria-hidden />
                  </Link>
                ) : null}
              </div>
            </section>

            <section className="home-period" aria-labelledby="home-period-title">
              <h2 id="home-period-title" className="home-section-title">Activity</h2>
              <div className="home-period-panel">
                <SegmentedControl
                  ariaLabel="Activity period"
                  className="home-period-control"
                  options={DATE_RANGE_OPTIONS_LONG}
                  value={range}
                  onChange={setRange}
                />
                <dl className="home-metrics">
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
            </section>
          </div>

          <div className="home-feed">
            {data.needsAttention.length > 0 ? (
              <section aria-labelledby="home-attention-title">
                <div className="home-section-heading">
                  <h2 id="home-attention-title" className="home-section-title">Needs attention</h2>
                  <Link href="/ledger" className="home-section-link">
                    Ledger <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden />
                  </Link>
                </div>
                <ul className="home-trip-list">
                  {data.needsAttention.map((item) => (
                    <HomePurchaseRow key={item.id} purchase={item} showBalance />
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="home-recent-title">
              <div className="home-section-heading">
                <h2 id="home-recent-title" className="home-section-title">Recent trips</h2>
                <Link href="/purchases" className="home-section-link">
                  See all <ArrowRight size={14} strokeWidth={1.6} aria-hidden />
                </Link>
              </div>
              {data.recentPurchases.length === 0 ? (
                <div className="home-empty">
                  <p>No trips in this period</p>
                  <p>Log a shopping trip to start tracking spend and credit.</p>
                  <Link href="/purchases/new" prefetch={false} className="home-section-link">Add purchase</Link>
                </div>
              ) : (
                <ul className="home-trip-list">
                  {data.recentPurchases.map((item) => (
                    <HomePurchaseRow key={item.id} purchase={item} />
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </Page>
  );
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
