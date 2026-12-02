import type { ReactNode } from "react";
import Link from "next/link";
import type { AppHref } from "@/types/routes";
import { ArrowUpRight, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

/**
 * The one row system for Settings groups.
 *
 * A row is a 52px-min line: optional icon chip · label (+ description) ·
 * right slot. Dividers are inset to the text column so they never run under
 * icons. Pass `divider` on every row except the first in its group.
 */
export function SettingsRow({
  icon: Icon,
  label,
  description,
  right,
  divider = false,
  danger = false,
  href,
  externalHref,
  onClick,
  iconBgClassName,
  iconClassName,
}: {
  icon?: LucideIcon | React.ComponentType<{ className?: string }>;
  label: string;
  description?: ReactNode;
  /** Custom trailing content (status, control). Defaults to a chevron when actionable. */
  right?: ReactNode;
  divider?: boolean;
  danger?: boolean;
  /** Internal navigation (Next Link). */
  href?: AppHref;
  /** External URL — opens in a new tab with an external-link cue. */
  externalHref?: string;
  onClick?: () => void;
  iconBgClassName?: string;
  iconClassName?: string;
}) {
  const actionable = Boolean(href ?? externalHref ?? onClick);
  const interactive = Boolean(href ?? externalHref ?? onClick);

  const inner = (
    <>
      {divider ? (
        <span
          aria-hidden
          className={cn(
            "absolute top-0 right-0 h-px bg-line",
            Icon ? "left-[3.75rem]" : "left-4",
          )}
        />
      ) : null}

      {Icon ? (
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            iconBgClassName
              ? iconBgClassName
              : danger
                ? "bg-danger-soft text-danger"
                : "bg-surface-sunken text-ink-muted",
          )}
        >
          <Icon className={cn("size-4", iconClassName)} aria-hidden />
        </span>
      ) : null}

      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-sm",
            danger ? "font-medium text-danger" : "font-medium text-ink",
          )}
        >
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block truncate text-xs text-ink-muted">
            {description}
          </span>
        ) : null}
      </span>

      {right ?? null}

      {actionable && !right ? (
        externalHref ? (
          <ArrowUpRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
        ) : (
          <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
        )
      ) : null}
    </>
  );

  const base = cn(
    "relative flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
    interactive &&
      "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600",
    interactive && !danger
      ? "hover:bg-surface-muted active:bg-surface-muted"
      : null,
    interactive && danger ? "hover:bg-danger-soft/40 active:bg-danger-soft/60" : null,
  );

  if (href) {
    return (
      <Link href={href} className={base}>
        {inner}
      </Link>
    );
  }

  if (externalHref) {
    return (
      <a
        href={externalHref}
        target="_blank"
        rel="noopener noreferrer"
        className={base}
      >
        {inner}
      </a>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={base}>
        {inner}
      </button>
    );
  }

  return <div className={base}>{inner}</div>;
}

/** Eyebrow + group container shared by every Settings section. */
export function SettingsGroup({
  label,
  children,
  unboxed = false,
  className,
}: {
  label: string;
  children: ReactNode;
  /** Skip the card wrapper when children draw their own container. */
  unboxed?: boolean;
  className?: string;
}) {
  return (
    <section className={cn("mb-5", className)}>
      <h2 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
        {label}
      </h2>
      {unboxed ? (
        children
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface shadow-[var(--shadow-card)]">
          {children}
        </div>
      )}
    </section>
  );
}
