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
        "animate-page mx-auto w-full max-w-lg px-3 py-3 sm:px-4 sm:py-4",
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
        "mb-3 flex items-start justify-between gap-3 text-left sm:mb-4",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-[1.65rem] font-extrabold tracking-tight text-ink sm:text-[1.9rem]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-sm leading-snug text-ink-muted">{subtitle}</p>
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
    <section className={cn("mb-4 sm:mb-5", className)}>
      {title ? (
        <div className="mb-2 flex items-center justify-between gap-2 sm:mb-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted sm:text-sm">
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
