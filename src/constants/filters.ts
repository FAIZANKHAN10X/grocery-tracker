import type { DateRangePreset, StatusFilter } from "@/types";

export interface FilterOption<T extends string> {
  value: T;
  label: string;
}

/** Compact labels for dense mobile filters */
export const DATE_RANGE_OPTIONS: FilterOption<DateRangePreset>[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "all", label: "All" },
];

/** Longer labels when horizontal space allows (e.g. dashboard) */
export const DATE_RANGE_OPTIONS_LONG: FilterOption<DateRangePreset>[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
];

export const STATUS_FILTER_OPTIONS: FilterOption<StatusFilter>[] = [
  { value: "all", label: "All" },
  { value: "credit", label: "Credit" },
  { value: "partial", label: "Partial" },
  { value: "paid", label: "Paid" },
];
