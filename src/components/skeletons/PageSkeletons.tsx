import type { ReactNode } from "react";
import { HomeHeader } from "@/components/home/HomeHeader";
import { cn } from "@/utils/cn";
import {
  DetailItemRowSkeleton,
  PaymentRowSkeleton,
  PurchaseRowSkeleton,
  SettingsRowSkeleton,
  SkeletonBlock,
  SkeletonCard,
  SkeletonCircle,
  SkeletonField,
  SkeletonHeader,
  SkeletonListCard,
  SkeletonPage,
  SkeletonPagination,
  SkeletonSearch,
  SkeletonSegmented,
  StoreRowSkeleton,
  TopStoreRowSkeleton,
} from "./SkeletonPrimitives";

function rows(count: number, render: (index: number) => ReactNode) {
  return Array.from({ length: count }, (_, index) => render(index));
}

export function HomeDataSkeleton() {
  return (
    <div className="home-grid">
      <div className="home-overview">
        <div className="home-balance home-skeleton">
          <div className="home-balance-heading">
            <SkeletonBlock className="home-placeholder h-4 w-24" />
            <SkeletonBlock className="home-placeholder h-7 w-16 rounded-full" />
          </div>
          <SkeletonBlock className="home-placeholder mt-3 h-12 w-2/3" />
          <SkeletonBlock className="home-placeholder mt-2 h-3 w-28" />
          <div className="home-balance-actions">
            <SkeletonBlock className="home-placeholder h-11 w-32 rounded-[14px]" />
            <SkeletonBlock className="home-placeholder h-11 w-28 rounded-[14px]" />
          </div>
        </div>

        <div className="home-period">
          <SkeletonBlock className="h-6 w-20" />
          <div className="home-period-panel">
            <SkeletonBlock className="h-[52px] rounded-[13px]" />
            <div className="home-metrics">
              {rows(3, index => (
                <div key={index}>
                  <SkeletonBlock className="h-3 w-9" />
                  <SkeletonBlock className="mt-2 h-4 w-3/4" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="home-feed">
        {rows(2, section => (
          <div key={section}>
            <div className="home-section-heading">
              <SkeletonBlock className="h-6 w-36" />
              <SkeletonBlock className="h-3 w-12" />
            </div>
            <div className="home-trip-list divide-y divide-line">
              {rows(section === 0 ? 2 : 3, row => (
                <div key={row} className="home-trip">
                  <SkeletonBlock className="size-[42px] rounded-[15px]" />
                  <div>
                    <SkeletonBlock className="h-4 w-28 max-w-full" />
                    <SkeletonBlock className="mt-1.5 h-3 w-20 max-w-full" />
                  </div>
                  <SkeletonBlock className="h-4 w-16" />
                  <span className="w-[15px]" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <SkeletonPage className="home-page">
      <HomeHeader />
      <HomeDataSkeleton />
    </SkeletonPage>
  );
}

export function PurchasesDataSkeleton() {
  return (
    <>
      {rows(2, (group) => (
        <div key={group} className="mb-4 last:mb-0">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <SkeletonBlock className="h-3 w-16" />
            <SkeletonBlock className="h-3 w-12" />
          </div>
          <SkeletonListCard className="velto-history-skeleton">
            {rows(2, (index) => (
              <PurchaseRowSkeleton key={index} />
            ))}
          </SkeletonListCard>
        </div>
      ))}
      <SkeletonPagination />
    </>
  );
}

export function PurchasesSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader
        title="Purchases"
        subtitle="Shopping trips you’ve logged"
        action
      />
      <div className="velto-split">
        <div className="velto-filter space-y-2.5">
          <p className="velto-filter-title">Find a purchase</p>
          <SkeletonSearch />
          <SkeletonSegmented segments={3} />
          <SkeletonSegmented segments={4} />
        </div>
        <div>
          <PurchasesDataSkeleton />
        </div>
      </div>
    </SkeletonPage>
  );
}

export function PaymentsDataSkeleton() {
  return (
    <>
      {rows(2, (group) => (
        <div key={group} className="mb-4 last:mb-0">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <SkeletonBlock className="h-3 w-16" />
            <SkeletonBlock className="h-3 w-12" />
          </div>
          <SkeletonListCard className="velto-history-skeleton">
            {rows(2, (index) => (
              <PaymentRowSkeleton key={index} />
            ))}
          </SkeletonListCard>
        </div>
      ))}
      <SkeletonPagination />
    </>
  );
}

export function PaymentsSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader
        title="Payments"
        subtitle="Money you’ve put toward grocery credit"
      />
      <div className="velto-split">
        <div className="velto-filter space-y-2.5">
          <p className="velto-filter-title">Find a payment</p>
          <SkeletonSearch />
          <SkeletonSegmented segments={3} />
        </div>
        <div>
          <PaymentsDataSkeleton />
        </div>
      </div>
    </SkeletonPage>
  );
}

export function StoresDataSkeleton() {
  return (
    <SkeletonListCard className="velto-history-skeleton">
      {rows(5, (index) => (
        <StoreRowSkeleton key={index} />
      ))}
    </SkeletonListCard>
  );
}

export function StoresSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader title="Stores" subtitle="Places you’ve bought from" />
      <div className="velto-split">
        <div className="velto-filter">
          <p className="velto-filter-title">Find a store</p>
          <SkeletonSearch />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-3 w-12" />
          </div>
          <StoresDataSkeleton />
        </div>
      </div>
    </SkeletonPage>
  );
}

export function LedgerDataSkeleton() {
  return (
    <SkeletonListCard className="velto-history-skeleton">
      {rows(3, (index) => (
        <PurchaseRowSkeleton key={index} variant="ledger" />
      ))}
    </SkeletonListCard>
  );
}

export function LedgerSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader
        title="Credit ledger"
        subtitle="Trips you still owe money on"
      />
      <div className="velto-split">
        <div>
          <SkeletonSegmented className="mb-5" segments={3} />
          <div className="velto-forest mb-5">
            <SkeletonBlock className="h-2.5 w-24" />
            <SkeletonBlock className="mt-2.5 h-12 w-3/4" />
            <SkeletonBlock className="mt-2.5 h-3.5 w-40" />
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-3 w-12" />
          </div>
          <LedgerDataSkeleton />
          <SkeletonPagination />
        </div>
      </div>
    </SkeletonPage>
  );
}

export function ReportsDataSkeleton() {
  return (
    <div className="velto-report-grid">
      <section className="velto-receipt">
        <div className="px-1">
          <SkeletonBlock className="h-2.5 w-28" />
          <SkeletonBlock className="mt-2.5 h-12 w-2/3" />
          <SkeletonBlock className="mt-2.5 h-3.5 w-40" />
        </div>
        <div className="mt-4 grid grid-cols-3 divide-x divide-line rounded-[var(--radius-xl)] bg-surface py-4 max-[374px]:grid-cols-1 max-[374px]:divide-x-0 max-[374px]:divide-y">
          {rows(3, (index) => (
            <div
              key={index}
              className="px-3 max-[374px]:flex max-[374px]:items-baseline max-[374px]:justify-between max-[374px]:px-4 max-[374px]:py-2.5"
            >
              <SkeletonBlock className="h-2.5 w-12" />
              <SkeletonBlock className="mt-2 h-3.5 w-16 max-[374px]:mt-0" />
            </div>
          ))}
        </div>
      </section>

      <div className="mb-5">
        <div className="mb-2 px-1">
          <SkeletonBlock className="h-2.5 w-24" />
        </div>
        <SkeletonCard className="space-y-3">
          <SkeletonBlock className="h-2.5 w-full rounded-full" />
          {rows(3, (index) => (
            <div key={index} className="flex items-center justify-between gap-3">
              <SkeletonBlock className="h-3.5 w-16" />
              <SkeletonBlock className="h-3 w-24" />
            </div>
          ))}
        </SkeletonCard>
      </div>

      <div className="mb-5">
        <div className="mb-2 px-1">
          <SkeletonBlock className="h-2.5 w-32" />
        </div>
        <SkeletonListCard>
          {rows(3, (index) => (
            <TopStoreRowSkeleton key={index} />
          ))}
        </SkeletonListCard>
      </div>

      <div className="mb-5">
        <div className="mb-2 px-1">
          <SkeletonBlock className="h-2.5 w-20" />
        </div>
        <SkeletonListCard>
          {rows(2, (index) => (
            <PurchaseRowSkeleton key={index} variant="ledger" />
          ))}
        </SkeletonListCard>
      </div>
    </div>
  );
}

export function ReportsSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader
        title="Reports"
        subtitle="Where your grocery money goes"
      />
      <SkeletonSegmented className="velto-report-range mb-5" segments={3} />
      <ReportsDataSkeleton />
    </SkeletonPage>
  );
}

export function PurchaseDetailDataSkeleton() {
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <SkeletonBlock className="h-4 w-24" />
        <div className="flex gap-1">
          <SkeletonBlock className="size-11 rounded-lg" />
          <SkeletonBlock className="size-11 rounded-lg" />
        </div>
      </div>

      <div className="velto-split velto-detail">
        <div className="velto-receipt mb-5">
          <SkeletonBlock className="h-2.5 w-24" />
          <SkeletonBlock className="mt-2 h-5 w-1/2" />
          <SkeletonBlock className="mt-4 h-12 w-3/4" />
          <SkeletonBlock className="mt-2 h-3 w-36" />
          <div className="mt-5 grid grid-cols-2 divide-x divide-line rounded-[var(--radius-xl)] bg-surface py-3">
            {rows(2, (index) => (
              <div key={index} className="px-4">
                <SkeletonBlock className="h-2.5 w-12" />
                <SkeletonBlock className="mt-2 h-3.5 w-20" />
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-5">
            <div className="mb-2 px-1">
              <SkeletonBlock className="h-2.5 w-12" />
            </div>
            <SkeletonListCard>
              {rows(3, (index) => (
                <DetailItemRowSkeleton key={index} />
              ))}
              <li className="flex items-center justify-between gap-3 px-4 py-3">
                <SkeletonBlock className="h-3 w-12" />
                <SkeletonBlock className="h-3.5 w-16" />
              </li>
            </SkeletonListCard>
          </div>

          <div className="mb-5">
            <div className="mb-2 px-1">
              <SkeletonBlock className="h-2.5 w-20" />
            </div>
            <SkeletonListCard>
              {rows(2, (index) => (
                <PaymentRowSkeleton key={index} />
              ))}
            </SkeletonListCard>
          </div>

          <SkeletonBlock className="h-12 w-full rounded-full" />
        </div>
      </div>
    </>
  );
}

export function PurchaseDetailSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <PurchaseDetailDataSkeleton />
    </SkeletonPage>
  );
}

function SettingsGroupSkeleton({
  children,
  labelWidth = "w-20",
  unboxed = false,
}: {
  children: ReactNode;
  labelWidth?: string;
  unboxed?: boolean;
}) {
  return (
    <section className="mb-5">
      <div className="mb-2 px-1">
        <SkeletonBlock className={cn("h-2.5", labelWidth)} />
      </div>
      {unboxed ? (
        children
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-xl)] bg-surface">
          {children}
        </div>
      )}
    </section>
  );
}

export function SettingsSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader
        title="Settings"
        subtitle="Account, appearance, and connections"
      />

      <div className="velto-split velto-split-balanced">
        <div>
          <div className="velto-note mb-6 flex items-center gap-3.5">
            <SkeletonCircle className="size-12 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-1/3" />
              <SkeletonBlock className="h-3 w-1/2" />
            </div>
            <SkeletonBlock className="h-7 w-20 shrink-0 rounded-full" />
          </div>

          <SettingsGroupSkeleton labelWidth="w-24">
            <div className="flex items-start gap-3 px-4 py-3.5">
              <SkeletonBlock className="size-8 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <SkeletonBlock className="h-3.5 w-24" />
                <SkeletonBlock className="h-2.5 w-40" />
                <SkeletonSegmented className="mt-3" segments={3} />
              </div>
            </div>
          </SettingsGroupSkeleton>

        </div>
        <div>
          <SettingsGroupSkeleton labelWidth="w-24" unboxed>
            <SkeletonCard className="p-0">
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <SkeletonBlock className="size-8 shrink-0 rounded-lg" />
                  <SkeletonBlock className="h-3.5 w-20" />
                </div>
                <SkeletonBlock className="h-6 w-20 rounded-full" />
              </div>
              {rows(3, (index) => (
                <SettingsRowSkeleton key={index} />
              ))}
            </SkeletonCard>
          </SettingsGroupSkeleton>

          <SettingsGroupSkeleton labelWidth="w-20">
            {rows(3, (index) => (
              <SettingsRowSkeleton key={index} />
            ))}
          </SettingsGroupSkeleton>

          <SettingsGroupSkeleton labelWidth="w-20">
            <SettingsRowSkeleton />
            <SettingsRowSkeleton description={false} />
          </SettingsGroupSkeleton>

        </div>
      </div>
      <SettingsGroupSkeleton labelWidth="w-20">
        <SettingsRowSkeleton description={false} trailing={false} />
      </SettingsGroupSkeleton>

      <div className="space-y-2 px-1 pb-2">
        <SkeletonBlock className="h-2.5 w-24" />
        <SkeletonBlock className="h-2.5 w-40" />
      </div>
    </SkeletonPage>
  );
}

export function AddPurchaseSkeleton() {
  return (
    <SkeletonPage className="velto-page">
      <SkeletonHeader
        title="New purchase"
        subtitle="Log a shopping trip like a receipt"
      />

      <div className="velto-compose">
        <div>
          <div className="mb-2 px-1">
            <SkeletonBlock className="h-2.5 w-12" />
          </div>
          <div className="space-y-3 rounded-[var(--radius-xl)] bg-surface p-4">
            <SkeletonField labelWidth="w-10" />
            <SkeletonField labelWidth="w-24" />
            <SkeletonField labelWidth="w-12" />
          </div>
        </div>

        <div className="velto-compose-items">
          <div className="mb-2 px-1">
            <SkeletonBlock className="h-2.5 w-16" />
          </div>
          <div className="overflow-hidden rounded-[var(--radius-xl)] bg-surface">
            <div className="px-4 py-5">
              <SkeletonBlock className="h-3.5 w-2/3" />
            </div>
            <div className="space-y-3 border-t border-line p-4">
              <SkeletonBlock className="h-2.5 w-16" />
              <SkeletonField labelWidth="w-20" />
              <div className="grid grid-cols-2 gap-2">
                <SkeletonField labelWidth="w-16" />
                <SkeletonField labelWidth="w-24" />
              </div>
              <SkeletonBlock className="h-11 w-full rounded-full" />
            </div>
          </div>
        </div>

        <div className="velto-compose-payment">
          <div className="mb-2 px-1">
            <SkeletonBlock className="h-2.5 w-20" />
          </div>
          <div className="space-y-4 rounded-[var(--radius-xl)] bg-surface p-4">
            <SkeletonBlock className="h-2.5 w-24" />
            <SkeletonBlock className="h-8 w-1/3" />
            <SkeletonSegmented segments={3} />
            <SkeletonBlock className="h-16 w-full rounded-[var(--radius-lg)]" />
          </div>
        </div>

        <SkeletonBlock className="velto-compose-submit h-12 w-full rounded-[14px]" />
      </div>
    </SkeletonPage>
  );
}
