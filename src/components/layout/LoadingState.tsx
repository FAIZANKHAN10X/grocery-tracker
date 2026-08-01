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
        "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-line bg-surface py-14 text-ink-muted shadow-[var(--shadow-card)]",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div
        className="size-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600"
        aria-hidden
      />
      <p className="text-sm font-medium">{label}</p>
    </div>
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
