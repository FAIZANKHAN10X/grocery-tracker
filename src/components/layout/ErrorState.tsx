import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-danger/15 bg-danger-soft/40 px-6 py-12 text-center"
    >
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-surface text-danger shadow-sm">
        <AlertTriangle className="size-6" aria-hidden />
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {message ? (
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-muted">
          {message}
        </p>
      ) : null}
      {onRetry ? (
        <Button className="mt-5 min-h-11" size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
