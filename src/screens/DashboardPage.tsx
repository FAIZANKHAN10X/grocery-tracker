"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  HandCoins,
  Plus,
  Receipt,
  Wallet,
} from "lucide-react";
import {
  Button,
  Card,
  Page,
  PageHeader,
  Section,
  SegmentedControl,
  StatCard,
} from "@/components/ui";
import { ErrorState } from "@/components/layout/ErrorState";
import { SkeletonCard } from "@/components/layout/LoadingState";
import { EmptyState } from "@/components/layout/EmptyState";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import { DATE_RANGE_OPTIONS_LONG } from "@/constants/filters";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getDashboardData } from "@/services";
import type { DateRangePreset } from "@/types";
import { formatCurrency } from "@/utils/format";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  useDocumentTitle("Home");
  const router = useRouter();
  const [range, setRange] = useState<DateRangePreset>("month");

  const dashboard = useAsync(() => getDashboardData({ range }), [range]);

  return (
    <Page>
      <PageHeader
        title={greeting()}
        subtitle="Your grocery spend and credit at a glance"
        action={
          <Button
            size="sm"
            variant="secondary"
            className="bg-brand-50 text-brand-700 hover:bg-brand-100 active:bg-brand-100 dark:text-brand-700"
            onClick={() => router.push("/purchases/new")}
            aria-label="New purchase"
          >
            <Plus className="size-4" aria-hidden />
            Add
          </Button>
        }
      />

      {dashboard.isLoading ? (
        <div className="mb-4 space-y-3">
          <SkeletonCard className="h-28" />
          <div className="grid grid-cols-2 gap-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ) : null}

      {dashboard.error && !dashboard.data ? (
        <ErrorState message={dashboard.error} onRetry={dashboard.reload} />
      ) : null}

      {dashboard.data ? (
        <div
          className={
            dashboard.isRefreshing
              ? "opacity-70 transition-opacity"
              : undefined
          }
          aria-busy={dashboard.isRefreshing || undefined}
        >
          {/* Hero: live still owing */}
          <Section>
            <Card
              className={
                dashboard.data.openTotal > 0
                  ? "border-warning/20 bg-warning-soft"
                  : "border-success/25 bg-success-soft"
              }
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Still owing
              </p>
              <p
                className={`money-display mt-2 text-[2.6rem] sm:text-5xl ${
                  dashboard.data.openTotal > 0 ? "text-warning" : "text-success"
                }`}
              >
                {formatCurrency(dashboard.data.openTotal)}
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                {dashboard.data.openCount === 0
                  ? "You’re all clear — nothing on credit."
                  : `Across ${dashboard.data.openCount} open trip${dashboard.data.openCount === 1 ? "" : "s"}`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {dashboard.data.openTotal > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => router.push("/ledger")}
                  >
                    Open ledger
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant={dashboard.data.openTotal > 0 ? "ghost" : "primary"}
                  onClick={() => router.push("/purchases/new")}
                >
                  New purchase
                </Button>
              </div>
            </Card>
          </Section>

          <SegmentedControl
            ariaLabel="Activity period"
            className="mb-3"
            options={DATE_RANGE_OPTIONS_LONG}
            value={range}
            onChange={setRange}
          />

          <Section>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <StatCard
                label="Spent"
                value={formatCurrency(dashboard.data.summary.totalSpent)}
                hint={`${dashboard.data.summary.purchaseCount} trips`}
                icon={<Receipt />}
                tone="brand"
              />
              <StatCard
                label="Paid"
                value={formatCurrency(dashboard.data.summary.totalPaid)}
                hint="Toward groceries"
                icon={<HandCoins />}
                tone="success"
              />
            </div>
          </Section>

          {dashboard.data.needsAttention.length > 0 ? (
            <Section
              title="Needs attention"
              action={
                <Link
                  href="/ledger"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700"
                >
                  Ledger <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              }
            >
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {dashboard.data.needsAttention.map((item) => (
                    <PurchaseListItem
                      key={item.id}
                      purchase={item}
                      variant="ledger"
                      to={`/purchases/${item.id}`}
                    />
                  ))}
                </ul>
              </Card>
            </Section>
          ) : null}

          <Section
            title="Recent trips"
            action={
              <Link
                href="/purchases"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700"
              >
                All <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          >
            {dashboard.data.recentPurchases.length === 0 ? (
              <EmptyState
                title="No trips in this period"
                description="Log a shopping trip to start tracking spend and credit."
                actionLabel="New purchase"
                onAction={() => router.push("/purchases/new")}
              />
            ) : (
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {dashboard.data.recentPurchases.map((item) => (
                    <PurchaseListItem
                      key={item.id}
                      purchase={item}
                      to={`/purchases/${item.id}`}
                    />
                  ))}
                </ul>
              </Card>
            )}
          </Section>
        </div>
      ) : null}

      <Section title="Shortcuts">
        <div className="grid grid-cols-2 gap-2">
          <QuickLink
            href="/ledger"
            label="Credit ledger"
            icon={<Wallet className="size-4" />}
          />
          <QuickLink
            href="/payments"
            label="Payments"
            icon={<HandCoins className="size-4" />}
          />
          <QuickLink
            href="/reports"
            label="Reports"
            icon={<Receipt className="size-4" />}
          />
          <QuickLink href="/stores" label="Stores" />
        </div>
      </Section>
    </Page>
  );
}

function QuickLink({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface px-3 py-3 text-center text-sm font-medium text-ink shadow-sm transition-all duration-150 hover:border-brand-200 hover:bg-brand-50/60 active:scale-[0.97] active:bg-brand-50"
    >
      {icon}
      {label}
    </Link>
  );
}
