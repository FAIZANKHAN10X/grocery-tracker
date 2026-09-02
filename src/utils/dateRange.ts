import {
  endOfMonth,
  endOfWeek,
  format,
  isThisMonth,
  isThisWeek,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { DateRangePreset } from "@/types";

export type DateRangeBounds = { start: string; end: string };

/**
 * Canonical week/month bounds in `yyyy-MM-dd` (DATE column) form.
 * Deterministic for Supabase queries: week starts Monday, month is
 * calendar month. Computed from local time once — callers pass the
 * result into `.gte("purchase_date", start).lte("purchase_date", end)`.
 * Returns null for "all" (no bound) so callers can skip the filter.
 */
export function getDateRangeBounds(
  range: DateRangePreset,
  now: Date = new Date(),
): DateRangeBounds | null {
  if (range === "all") return null;
  if (range === "week") {
    const start = startOfWeek(now, { weekStartsOn: 1 });
    const end = endOfWeek(now, { weekStartsOn: 1 });
    return { start: format(start, "yyyy-MM-dd"), end: format(end, "yyyy-MM-dd") };
  }
  if (range === "month") {
    const start = startOfMonth(now);
    const end = endOfMonth(now);
    return { start: format(start, "yyyy-MM-dd"), end: format(end, "yyyy-MM-dd") };
  }
  return null;
}

/** Whether an ISO calendar date falls in the active range preset. */
export function matchesDateRange(
  isoDate: string,
  range: DateRangePreset = "all",
): boolean {
  if (range === "all") return true;
  try {
    const date = parseISO(isoDate);
    if (range === "week") return isThisWeek(date, { weekStartsOn: 1 });
    if (range === "month") return isThisMonth(date);
    return true;
  } catch {
    return true;
  }
}
