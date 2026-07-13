import type { Store } from "@/types";

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Local filter for store lists (avoids re-fetch on every keystroke). */
export function filterStoresByQuery(stores: Store[], search: string): Store[] {
  const q = search.trim().toLowerCase();
  if (!q) return stores;
  return stores.filter(
    (s) =>
      s.name.toLowerCase().includes(q) || s.notes?.toLowerCase().includes(q),
  );
}
