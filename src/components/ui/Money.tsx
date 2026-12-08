import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/format";

/**
 * Currency display with a legible split between the whole amount and the
 * paise. The formatted string comes from the single INR formatter, so
 * grouping, symbol and precision stay identical to the rest of the app.
 *
 * The visible split is hidden from assistive tech and replaced with the full
 * formatted amount, so screen readers read “₹1,234.50”, not “₹1,234 point 50”.
 */
export function Money({
  amount,
  className,
  decimalsClassName,
  splitDecimals = true,
}: {
  amount: number;
  className?: string;
  decimalsClassName?: string;
  /** Set false in tight inline metrics where the paise must stay full-size. */
  splitDecimals?: boolean;
}) {
  const formatted = formatCurrency(amount);
  const match = splitDecimals
    ? formatted.match(/^(.*?)([.,]\d{2})$/)
    : null;
  const whole = match ? match[1] : formatted;
  const decimals = match ? match[2] : "";

  return (
    <span className={cn("money-display whitespace-nowrap", className)}>
      <span className="sr-only">{formatted}</span>
      <span aria-hidden>
        {whole}
        {decimals ? (
          <span className={cn("money-decimals", decimalsClassName)}>
            {decimals}
          </span>
        ) : null}
      </span>
    </span>
  );
}
