import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import {
  DetailItemRowSkeleton,
  PaymentRowSkeleton,
  PurchaseRowSkeleton,
  SettingsRowSkeleton,
  SkeletonBlock,
  SkeletonButton,
  SkeletonCard,
  SkeletonCircle,
  SkeletonField,
  SkeletonHeader,
  SkeletonListCard,
  SkeletonPage,
  SkeletonPagination,
  SkeletonSearch,
  SkeletonSection,
  SkeletonSectionTitle,
  SkeletonSegmented,
  SkeletonStatGrid,
  StoreRowSkeleton,
  TopStoreRowSkeleton,
} from "./SkeletonPrimitives";

function rows(count: number, render: (index: number) => ReactNode) {
  return Array.from({ length: count }, (_, index) => render(index));
}

export function HomeDataSkeleton() {
  return (
    <>
      <div className="mb-6 rounded-[var(--radius-xl)] bg-surface p-5">
        <div className="flex items-center gap-2">
          <SkeletonCircle className="size-2" />
          <SkeletonBlock className="h-3 w-24" />
        </div>
        <SkeletonBlock className="mt-3 h-11 w-3/4" />
        <SkeletonBlock className="mt-3 h-3.5 w-2/3" />
        <div className="mt-5 flex flex-wrap gap-2">
          <SkeletonButton className="w-32" />
          <SkeletonButton className="w-28" />
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between px-1">
        <SkeletonBlock className="h-3 w-16" />
        <SkeletonBlock className="h-3 w-20" />
      </div>
      <SkeletonSegmented className="mb-3" segments={3} />

      <div className="mb-6 overflow-hidden rounded-[var(--radius-xl)] bg-surface">
        <div className="grid grid-cols-3 divide-x divide-line max-[374px]:grid-cols-1 max-[374px]:divide-x-0 max-[374px]:divide-y">
          {rows(3, (index) => (
            <div key={index} className="px-2 py-3.5 first:pl-3.5 last:pr-3.5 max-[374px]:px-4 max-[374px]:py-3">
              <SkeletonBlock className="h-3 w-12" />
              <SkeletonBlock className="mt-2 h-4 w-16" />
            </div>
          ))}
        </div>
      </div>

      <SkeletonSection>
        <SkeletonSectionTitle action />
        <SkeletonListCard>
          {rows(2, (index) => (
            <PurchaseRowSkeleton key={index} variant="ledger" />
          ))}
        </SkeletonListCard>
      </SkeletonSection>

      <SkeletonSection>
        <SkeletonSectionTitle action />
        <SkeletonListCard>
          {rows(3, (index) => (
            <PurchaseRowSkeleton key={index} />
          ))}
        </SkeletonListCard>
      </SkeletonSection>
    </>
  );
}

export function HomeSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonHeader />
      <HomeDataSkeleton />
    </SkeletonPage>
  );
}

export function PurchasesDataSkeleton() {
  return (
    <>
      <SkeletonListCard>
        {rows(4, (index) => (
          <PurchaseRowSkeleton key={index} />
        ))}
      </SkeletonListCard>
      <SkeletonPagination />
    </>
  );
}

export function PurchasesSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonHeader
        title="Purchases"
        subtitle="Shopping trips you’ve logged"
      />
      <div className="mb-3 space-y-2">
        <SkeletonSearch />
        <SkeletonSegmented segments={3} />
        <SkeletonSegmented segments={4} />
      </div>
      <SkeletonSection>
        <PurchasesDataSkeleton />
      </SkeletonSection>
    </SkeletonPage>
  );
}

export function PaymentsDataSkeleton() {
  return (
    <>
      <SkeletonListCard>
        {rows(4, (index) => (
          <PaymentRowSkeleton key={index} />
        ))}
      </SkeletonListCard>
      <SkeletonPagination />
    </>
  );
}

export function PaymentsSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonHeader
        title="Payments"
        subtitle="Money you’ve put toward grocery credit"
      />
      <div className="mb-3 space-y-2">
        <SkeletonSearch />
        <SkeletonSegmented segments={3} />
      </div>
      <SkeletonSection>
        <PaymentsDataSkeleton />
      </SkeletonSection>
    </SkeletonPage>
  );
}

export function StoresDataSkeleton() {
  return (
    <SkeletonListCard>
      {rows(5, (index) => (
        <StoreRowSkeleton key={index} />
      ))}
    </SkeletonListCard>
  );
}

export function StoresSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonHeader title="Stores" subtitle="Places you’ve bought from" />
      <div className="mb-4">
        <SkeletonSearch />
      </div>
      <SkeletonSection>
        <StoresDataSkeleton />
      </SkeletonSection>
    </SkeletonPage>
  );
}

export function LedgerDataSkeleton() {
  return (
    <SkeletonListCard>
      {rows(4, (index) => (
        <PurchaseRowSkeleton key={index} variant="ledger" />
      ))}
    </SkeletonListCard>
  );
}

export function LedgerSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonHeader
        title="Credit ledger"
        subtitle="Trips you still owe money on"
      />
      <SkeletonSegmented className="mb-3" segments={3} />
      <div className="mb-3 rounded-[var(--radius-md)] border border-warning/20 bg-warning-soft/70 px-3 py-2">
        <SkeletonBlock className="h-3.5 w-40" />
      </div>
      <SkeletonSection>
        <LedgerDataSkeleton />
      </SkeletonSection>
    </SkeletonPage>
  );
}

export function ReportsDataSkeleton() {
  return (
    <>
      <SkeletonSection>
        <SkeletonStatGrid count={4} />
      </SkeletonSection>

      <SkeletonSection>
        <SkeletonSectionTitle />
        <SkeletonCard className="space-y-3">
          {rows(3, (index) => (
            <div key={index}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <SkeletonBlock className="h-3.5 w-12" />
                <SkeletonBlock className="h-3 w-16" />
              </div>
              <SkeletonBlock className="h-2 w-full rounded-full" />
            </div>
          ))}
        </SkeletonCard>
      </SkeletonSection>

      <SkeletonSection>
        <SkeletonSectionTitle action />
        <SkeletonListCard>
          {rows(3, (index) => (
            <TopStoreRowSkeleton key={index} />
          ))}
        </SkeletonListCard>
      </SkeletonSection>
    </>
  );
}

export function ReportsSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonHeader
        title="Reports"
        subtitle="Where your grocery money goes"
      />
      <SkeletonSegmented className="mb-4" segments={3} />
      <ReportsDataSkeleton />
    </SkeletonPage>
  );
}

export function PurchaseDetailDataSkeleton() {
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <SkeletonBlock className="h-4 w-24" />
        <div className="flex gap-1">
          <SkeletonBlock className="size-11 rounded-lg" />
          <SkeletonBlock className="size-11 rounded-lg" />
        </div>
      </div>

      <SkeletonHeader action />

      <SkeletonSection>
        <SkeletonCard className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {rows(6, (index) => (
              <div key={index} className="space-y-1.5">
                <SkeletonBlock className="h-2.5 w-12" />
                <SkeletonBlock className="h-3.5 w-20" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </SkeletonSection>

      <SkeletonSection>
        <SkeletonSectionTitle />
        <SkeletonListCard>
          {rows(3, (index) => (
            <DetailItemRowSkeleton key={index} />
          ))}
        </SkeletonListCard>
      </SkeletonSection>

      <SkeletonSection>
        <SkeletonSectionTitle />
        <SkeletonListCard>
          {rows(2, (index) => (
            <PaymentRowSkeleton key={index} />
          ))}
        </SkeletonListCard>
      </SkeletonSection>

      <SkeletonBlock className="h-12 w-full rounded-full" />
    </>
  );
}

export function PurchaseDetailSkeleton() {
  return (
    <SkeletonPage>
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
    <SkeletonPage>
      <SkeletonHeader
        title="Settings"
        subtitle="Account, appearance, and connections"
      />

      <div className="mb-6 flex items-center gap-3.5 px-1">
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
        <div className="px-4 py-3.5">
          <SkeletonBlock className="h-12 w-full rounded-[var(--radius-xl)]" />
        </div>
      </SettingsGroupSkeleton>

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
    <SkeletonPage>
      <SkeletonHeader
        title="New purchase"
        subtitle="Log a shopping trip like a receipt"
      />

      <div className="flex flex-col gap-4">
        <SkeletonCard className="space-y-3">
          <SkeletonField labelWidth="w-10" />
          <SkeletonField labelWidth="w-24" />
          <SkeletonField labelWidth="w-12" />
        </SkeletonCard>

        <SkeletonSection className="mb-0">
          <SkeletonSectionTitle />
          <SkeletonCard className="space-y-3">
            <SkeletonBlock className="h-3.5 w-1/2" />
            <div className="space-y-2 border-t border-line pt-3">
              <SkeletonBlock className="h-2.5 w-16" />
              <SkeletonField labelWidth="w-20" />
              <div className="grid grid-cols-2 gap-2">
                <SkeletonField labelWidth="w-16" />
                <SkeletonField labelWidth="w-24" />
              </div>
              <SkeletonBlock className="h-9 w-full rounded-full" />
            </div>
          </SkeletonCard>
        </SkeletonSection>

        <SkeletonCard className="space-y-3">
          <SkeletonBlock className="h-2.5 w-20" />
          <SkeletonBlock className="h-8 w-1/3" />
          <SkeletonSegmented segments={3} />
          <SkeletonBlock className="h-16 w-full rounded-[var(--radius-md)]" />
        </SkeletonCard>

        <SkeletonBlock className="h-12 w-full rounded-full" />
      </div>
    </SkeletonPage>
  );
}
