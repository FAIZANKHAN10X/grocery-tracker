import { cn } from "@/utils/cn";

export function LoadingState({
  label = "Loading…",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-10 text-ink-muted",
        className,
      )}
      role="status"
      aria-live="polite"
      data-perf-loading="true"
    >
      <div
        className="size-7 animate-spin rounded-full border-[2.5px] border-line-strong/30 border-t-brand-600"
        aria-hidden
      />
      <p className="text-sm font-medium tracking-tight">{label}</p>
    </div>
  );
}

export function InlineSpinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block size-4 animate-spin rounded-full border-2 border-current/30 border-t-current",
        className,
      )}
      aria-hidden
    />
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[var(--radius-lg)] border border-line bg-surface p-4",
        className,
      )}
    >
      <div className="mb-3 h-3 w-1/3 rounded bg-line-strong/40" />
      <div className="mb-2 h-5 w-2/3 rounded bg-line-strong/40" />
      <div className="h-3 w-1/2 rounded bg-surface-sunken" />
    </div>
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface shadow-[var(--shadow-card)]">
      <ul className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3.5">
            <div className="size-10 shrink-0 animate-pulse rounded-full bg-surface-sunken" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-line-strong/40" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-surface-sunken" />
            </div>
            <div className="h-4 w-16 animate-pulse rounded bg-line-strong/30" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SkeletonStats({ className }: { className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-2 sm:gap-3", className)}>
      <div className="animate-pulse rounded-[var(--radius-lg)] border border-line bg-surface p-4">
        <div className="mb-2 h-3 w-1/3 rounded bg-line-strong/40" />
        <div className="h-6 w-2/3 rounded bg-surface-sunken" />
        <div className="mt-2 h-3 w-1/2 rounded bg-line-strong/20" />
      </div>
      <div className="animate-pulse rounded-[var(--radius-lg)] border border-line bg-surface p-4">
        <div className="mb-2 h-3 w-1/3 rounded bg-line-strong/40" />
        <div className="h-6 w-2/3 rounded bg-surface-sunken" />
        <div className="mt-2 h-3 w-1/2 rounded bg-line-strong/20" />
      </div>
    </div>
  );
}

export function SkeletonHero({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[var(--radius-xl)] border border-line bg-surface p-5",
        className,
      )}
    >
      <div className="mb-3 h-3 w-1/4 rounded bg-line-strong/40" />
      <div className="mb-2 h-9 w-1/2 rounded bg-surface-sunken" />
      <div className="h-3 w-2/3 rounded bg-line-strong/20" />
      <div className="mt-4 flex gap-2">
        <div className="h-8 w-24 rounded-full bg-line-strong/30" />
        <div className="h-8 w-20 rounded-full bg-surface-sunken" />
      </div>
    </div>
  );
}
