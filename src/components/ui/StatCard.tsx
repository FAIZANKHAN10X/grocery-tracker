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
  /* Filled tonal blocks — color is the container, not a border accent. */
  const toneFill = {
    default: "",
    brand: "border-transparent bg-brand-50",
    warning: "border-transparent bg-warning-soft",
    success: "border-transparent bg-success-soft",
    danger: "border-transparent bg-danger-soft",
  } as const;

  const toneInk = {
    default: "text-ink",
    brand: "text-brand-800",
    warning: "text-warning",
    success: "text-success",
    danger: "text-danger",
  } as const;

  return (
    <Card
      padding="sm"
      className={cn("min-w-0 text-left", toneFill[tone], className)}
    >
      <div className="flex items-start justify-between gap-1.5">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          {label}
        </p>
        {icon ? (
          <span className="hidden text-ink-subtle sm:block [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
      </div>
      <p
        className={cn(
          "money-display mt-1 truncate text-xl sm:mt-1.5 sm:text-2xl",
          toneInk[tone],
        )}
      >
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
