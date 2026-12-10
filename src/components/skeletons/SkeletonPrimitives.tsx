import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui";
import { cn } from "@/utils/cn";

/**
 * Reusable skeleton building blocks.
 *
 * These are structural placeholders only: no data, no gradients, no shimmer.
 * The pulse is limited to users who have not asked for reduced motion.
 */
export function SkeletonPage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "mx-auto w-full max-w-lg px-4 py-4 sm:px-5 sm:py-5",
        className,
      )}
    >
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-md bg-surface-sunken motion-safe:animate-pulse",
        className,
      )}
    />
  );
}

export function SkeletonCircle({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-full bg-surface-sunken motion-safe:animate-pulse",
        className,
      )}
    />
  );
}

export function SkeletonButton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "h-9 w-20 shrink-0 rounded-full bg-surface-sunken motion-safe:animate-pulse",
        className,
      )}
    />
  );
}

export function SkeletonInput({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "h-11 w-full rounded-[var(--radius-sm)] bg-surface-sunken motion-safe:animate-pulse",
        className,
      )}
    />
  );
}

export function SkeletonField({
  labelWidth = "w-16",
  className,
}: {
  labelWidth?: string;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <SkeletonBlock className={cn("h-3.5", labelWidth)} />
      <SkeletonInput />
    </div>
  );
}

export function SkeletonSearch({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <SkeletonInput />
      <SkeletonCircle className="absolute top-1/2 left-3 size-4 -translate-y-1/2 bg-line-strong/30" />
    </div>
  );
}

export function SkeletonSegmented({
  segments = 3,
  className,
}: {
  segments?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "inline-flex w-full rounded-full bg-surface-sunken p-1",
        className,
      )}
    >
      {Array.from({ length: segments }).map((_, index) => (
        <div
          key={index}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-full",
            index === 0 ? "bg-surface shadow-[var(--shadow-thumb)]" : null,
          )}
        />
      ))}
    </div>
  );
}

export function SkeletonHeader({
  title,
  subtitle,
  action = false,
}: {
  title?: string;
  subtitle?: string;
  action?: boolean;
}) {
  if (title) {
    return (
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={action ? <SkeletonButton /> : undefined}
      />
    );
  }

  return (
    <header className="mb-4 flex items-start justify-between gap-3 sm:mb-5">
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className="h-8 w-2/3 sm:h-9" />
        <SkeletonBlock className="h-3.5 w-4/5" />
      </div>
      {action ? <SkeletonButton /> : null}
    </header>
  );
}

export function SkeletonSection({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 sm:mb-5", className)}>{children}</div>
  );
}

export function SkeletonSectionTitle({ action = false }: { action?: boolean }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 sm:mb-2.5">
      <SkeletonBlock className="h-3 w-24" />
      {action ? <SkeletonBlock className="h-3 w-12" /> : null}
    </div>
  );
}

export function SkeletonCard({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-[var(--radius-xl)] bg-surface p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SkeletonListCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "overflow-hidden rounded-[var(--radius-xl)] bg-surface",
        className,
      )}
    >
      <ul className="divide-y divide-line">{children}</ul>
    </div>
  );
}

export function SkeletonStatGrid({
  count = 2,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("grid grid-cols-2 gap-2 sm:gap-3", className)}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-[var(--radius-xl)] bg-surface p-3"
        >
          <SkeletonBlock className="h-2.5 w-1/2" />
          <SkeletonBlock className="mt-1.5 h-6 w-2/3" />
          <SkeletonBlock className="mt-1.5 h-2.5 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonPagination() {
  return (
    <div className="mt-3 flex items-center justify-between gap-2">
      <SkeletonBlock className="h-3 w-28" />
      <div className="flex gap-1">
        <SkeletonBlock className="h-9 w-20 rounded-full" />
        <SkeletonBlock className="h-9 w-16 rounded-full" />
      </div>
    </div>
  );
}

/** Mirrors PurchaseListItem in its default and ledger layouts. */
export function PurchaseRowSkeleton({
  variant = "default",
}: {
  variant?: "default" | "ledger" | "detail";
}) {
  if (variant === "ledger") {
    return (
      <li className="min-h-[108px] px-3 py-3 sm:px-4">
        <div className="flex items-start justify-between gap-3">
          <SkeletonBlock className="velto-skeleton-tile" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonBlock className="h-3.5 w-3/5" />
            <SkeletonBlock className="h-3 w-2/3" />
            <SkeletonBlock className="h-3 w-4/5" />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <SkeletonBlock className="h-3.5 w-14" />
            <SkeletonBlock className="h-2.5 w-8" />
            <SkeletonBlock className="h-5 w-14 rounded-full" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <SkeletonBlock className="h-3 w-20" />
          <SkeletonBlock className="h-3 w-16" />
        </div>
      </li>
    );
  }

  return (
    <li
      className={cn(
        "px-3 py-3 sm:px-4",
        variant === "detail" ? "min-h-[62px]" : "min-h-[84px]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
          <SkeletonBlock className="velto-skeleton-tile" />
        <div className="min-w-0 flex-1 space-y-2">
          <SkeletonBlock className="h-3.5 w-3/5" />
          <SkeletonBlock className="h-3 w-2/3" />
          {variant === "default" ? (
            <SkeletonBlock className="h-3 w-4/5" />
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <SkeletonBlock className="h-3.5 w-14" />
          <SkeletonBlock className="h-5 w-14 rounded-full" />
          {variant === "default" ? (
            <SkeletonBlock className="h-2.5 w-10" />
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** Mirrors PaymentListItem. */
export function PaymentRowSkeleton() {
  return (
    <li className="flex min-h-[68px] items-center justify-between gap-3 px-3 py-3 sm:px-4">
      <SkeletonBlock className="velto-skeleton-tile" />
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className="h-3.5 w-2/3" />
        <SkeletonBlock className="h-3 w-1/2" />
      </div>
      <SkeletonBlock className="h-3.5 w-14 shrink-0" />
    </li>
  );
}

/** Mirrors the store rows on the Stores page. */
export function StoreRowSkeleton() {
  return (
    <li className="flex min-h-[64px] items-center gap-3 px-3 py-3 sm:px-4">
      <SkeletonCircle className="size-10 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className="h-3.5 w-2/5" />
        <SkeletonBlock className="h-3 w-3/5" />
      </div>
      <div className="shrink-0 space-y-1.5">
        <SkeletonBlock className="ml-auto h-3.5 w-14" />
        <SkeletonBlock className="ml-auto h-2.5 w-10" />
      </div>
    </li>
  );
}

/** Mirrors the ranked rows in Reports → Top stores. */
export function TopStoreRowSkeleton() {
  return (
    <li className="flex min-h-[64px] items-center gap-3 px-3 py-3 sm:px-4">
      <SkeletonCircle className="size-8 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className="h-3.5 w-2/5" />
        <SkeletonBlock className="h-3 w-3/5" />
      </div>
      <SkeletonBlock className="h-3.5 w-14 shrink-0" />
    </li>
  );
}

/** Mirrors a purchase line on Purchase Details. */
export function DetailItemRowSkeleton() {
  return (
    <li className="flex min-h-[62px] items-start justify-between gap-3 px-3 py-3 sm:px-4">
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className="h-3.5 w-2/5" />
        <SkeletonBlock className="h-3 w-1/3" />
      </div>
      <SkeletonBlock className="h-3.5 w-14 shrink-0" />
    </li>
  );
}

/** Mirrors one SettingsRow. */
export function SettingsRowSkeleton({
  description = true,
  trailing = true,
}: {
  description?: boolean;
  trailing?: boolean;
}) {
  return (
    <div className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
      <SkeletonBlock className="size-8 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2">
        <SkeletonBlock className="h-3.5 w-2/5" />
        {description ? <SkeletonBlock className="h-2.5 w-3/5" /> : null}
      </div>
      {trailing ? <SkeletonBlock className="size-4 shrink-0 rounded" /> : null}
    </div>
  );
}
