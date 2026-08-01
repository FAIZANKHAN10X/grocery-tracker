import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui";

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-line bg-surface px-6 py-12 text-center shadow-[var(--shadow-card)]">
      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        {icon ?? <Inbox className="size-6" aria-hidden />}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-muted">
          {description}
        </p>
      ) : null}
      {actionLabel && onAction ? (
        <Button className="mt-5 min-h-11 px-5" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
