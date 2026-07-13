import { isThisMonth, isThisWeek, parseISO } from "date-fns";
import type { DateRangePreset } from "@/types";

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
