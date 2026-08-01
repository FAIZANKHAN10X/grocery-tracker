import type { ReactNode } from "react";
import { Card } from "./Card";
import { cn } from "@/utils/cn";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: "default" | "brand" | "warning" | "success" | "danger";
  className?: string;
}) {
  const toneBorder = {
    default: "border-line",
    brand: "border-brand-200 bg-brand-50/70",
    warning: "border-warning/25 bg-warning-soft/80",
    success: "border-success/25 bg-success-soft/80",
    danger: "border-danger/25 bg-danger-soft/80",
  } as const;

  return (
    <Card
      padding="sm"
      className={cn("min-w-0 text-left", toneBorder[tone], className)}
    >
      <div className="flex items-start justify-between gap-1.5">
        <p className="truncate text-[11px] font-medium text-ink-muted sm:text-xs">
          {label}
        </p>
        {icon ? (
          <span className="hidden text-ink-subtle sm:block [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-1 truncate text-base font-semibold tracking-tight text-ink tabular-nums sm:mt-1.5 sm:text-lg">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 truncate text-[11px] text-ink-subtle sm:text-xs">
          {hint}
        </p>
      ) : null}
    </Card>
  );
}
