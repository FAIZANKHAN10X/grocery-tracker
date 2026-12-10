import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export function Page({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-lg px-4 py-4 sm:px-5 sm:py-5",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "velto-heading mb-4 flex items-start justify-between gap-3 text-left sm:mb-5",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-ink sm:text-[2.25rem]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 max-w-[34ch] text-[15px] leading-snug text-ink-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function Section({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mb-5", className)}>
      {title ? (
        <div className="mb-2 flex min-h-6 items-end justify-between gap-2 px-1">
          <h2 className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
