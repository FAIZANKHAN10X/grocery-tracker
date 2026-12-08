import { cn } from "@/utils/cn";
import { initials } from "@/utils/string";

const sizeClasses = {
  sm: "size-8 text-[11px]",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
} as const;

/**
 * The one store/purchase monogram: a quiet tinted circle with initials.
 * Fixed brand tint so stores, receipts and report rows read as one system.
 */
export function Monogram({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof sizeClasses;
  className?: string;
}) {
  const label = initials(name) || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold tracking-wide text-brand-700",
        sizeClasses[size],
        className,
      )}
    >
      {label}
    </span>
  );
}
