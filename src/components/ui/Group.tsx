import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/**
 * iOS-style grouped container: an opaque rounded surface with inset dividers
 * between rows. Children are expected to be a list (or a set of rows) and use
 * the `grouped-list` class when they need automatic separators.
 */
export function Group({
  label,
  action,
  children,
  className,
  bodyClassName,
}: {
  label?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("velto-group mb-5", className)}>
      {label || action ? (
        <div className="velto-group-head mb-2 flex min-h-6 items-center justify-between gap-2 px-1">
          {label ? (
            <h2 className="velto-group-title text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
              {label}
            </h2>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      <div
        className={cn(
          "velto-group-body overflow-hidden rounded-[var(--radius-xl)] bg-surface",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}
