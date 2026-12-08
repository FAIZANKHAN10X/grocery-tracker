import { format, isToday, isYesterday, parseISO } from "date-fns";

export type DateGroup<T> = {
  /** ISO date key shared by the group. */
  key: string;
  /** "Today", "Yesterday", or a short date. */
  label: string;
  /** Weekday or short date, shown muted beside the label. */
  meta: string;
  /** Sum of the group's amounts (for a day total). */
  total: number;
  items: T[];
};

/**
 * Relative date label for a YYYY-MM-DD string.
 * Uses local time, matching every other date in the app.
 */
export function dateGroupLabel(iso: string): { label: string; meta: string } {
  try {
    const date = parseISO(iso);
    if (isToday(date)) return { label: "Today", meta: format(date, "d MMM") };
    if (isYesterday(date)) {
      return { label: "Yesterday", meta: format(date, "d MMM") };
    }
    return { label: format(date, "d MMM"), meta: format(date, "EEEE") };
  } catch {
    return { label: iso, meta: "" };
  }
}

/**
 * Collapse an already-ordered list into consecutive date sections.
 * Order is preserved; nothing is re-sorted, so the service remains the
 * source of truth for ordering.
 */
export function groupByDate<T>(
  items: readonly T[],
  getDate: (item: T) => string,
  getAmount: (item: T) => number,
): DateGroup<T>[] {
  const groups: DateGroup<T>[] = [];
  const byKey = new Map<string, DateGroup<T>>();

  for (const item of items) {
    const key = getDate(item);
    let group = byKey.get(key);
    if (!group) {
      group = { key, ...dateGroupLabel(key), total: 0, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
    group.total += getAmount(item);
  }

  return groups;
}
