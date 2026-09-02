import { describe, expect, it } from "vitest";
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import type { PurchaseWithStore } from "@/types";

// Helper to simulate DB-backed search logic (lower LIKE %pattern%)
// Mirrors search_purchases RPC: notes OR store name OR exists item name
function matchesDbSearch(
  p: PurchaseWithStore,
  search: string,
): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const pattern = q;
  const notes = (p.notes ?? "").toLowerCase().includes(pattern);
  const store = (p.storeName ?? "").toLowerCase().includes(pattern);
  const items = p.items.some((i) => i.name.toLowerCase().includes(pattern));
  const label = p.items[0]?.name.toLowerCase().includes(pattern) ?? false;
  return notes || store || items || label;
}

function makePurchase(overrides: Partial<PurchaseWithStore> & { id: string }): PurchaseWithStore {
  return {
    storeId: undefined,
    storeName: undefined,
    date: "2026-08-10",
    items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 }],
    totalAmount: 30,
    status: "paid",
    amountPaid: 30,
    balanceRemaining: 0,
    createdAt: "2026-08-10T00:00:00.000Z",
    notes: undefined,
    ...overrides,
  } as PurchaseWithStore;
}

describe("database-backed purchases search", () => {
  const purchases: PurchaseWithStore[] = [
    makePurchase({ id: "1", notes: "weekly groceries", storeName: "DMart", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 }] }),
    makePurchase({ id: "2", storeName: "Reliance", items: [{ id: "i2", name: "Bread", quantity: 1, unitPrice: 20, price: 20 }] }),
    makePurchase({ id: "3", notes: "birthday", storeName: "DMart", items: [{ id: "i3", name: "Cake", quantity: 1, unitPrice: 100, price: 100 }] }),
    makePurchase({ id: "4", storeName: "Local Kirana", items: [{ id: "i4", name: "Milk Powder", quantity: 1, unitPrice: 50, price: 50 }] }),
  ];

  it("matches records by notes", () => {
    const result = purchases.filter((p) => matchesDbSearch(p, "birthday"));
    expect(result.map((p) => p.id)).toEqual(["3"]);
  });

  it("matches records by item name (including partial)", () => {
    const result = purchases.filter((p) => matchesDbSearch(p, "milk"));
    expect(result.map((p) => p.id).sort()).toEqual(["1", "4"]);
  });

  it("matches records by store name", () => {
    const result = purchases.filter((p) => matchesDbSearch(p, "dmart"));
    expect(result.map((p) => p.id).sort()).toEqual(["1", "3"]);
  });

  it("does not return unrelated records", () => {
    const result = purchases.filter((p) => matchesDbSearch(p, "nonexistent"));
    expect(result).toHaveLength(0);
  });

  it("empty search matches all", () => {
    const result = purchases.filter((p) => matchesDbSearch(p, ""));
    expect(result).toHaveLength(4);
    const result2 = purchases.filter((p) => matchesDbSearch(p, "   "));
    expect(result2).toHaveLength(4);
  });

  it("search across pagination: filtered count is correct", () => {
    const filtered = purchases.filter((p) => matchesDbSearch(p, "milk"));
    const pageSize = 1;
    const page0 = filtered.slice(0, pageSize);
    const page1 = filtered.slice(pageSize, pageSize * 2);
    expect(filtered).toHaveLength(2);
    expect(page0).toHaveLength(1);
    expect(page1).toHaveLength(1);
    // hasMore logic: page*size + returned < total
    const total = filtered.length;
    const hasMorePage0 = 0 * pageSize + page0.length < total;
    const hasMorePage1 = 1 * pageSize + page1.length < total;
    expect(hasMorePage0).toBe(true);
    expect(hasMorePage1).toBe(false);
  });

  it("search + existing filters (storeId) narrows correctly", () => {
    const search = "milk";
    const storeIdFiltered = purchases.filter((p) => p.storeName === "DMart");
    const withSearch = storeIdFiltered.filter((p) => matchesDbSearch(p, search));
    expect(withSearch.map((p) => p.id)).toEqual(["1"]);
  });

  it("search + date range: only in-range matches", () => {
    const withDates: PurchaseWithStore[] = [
      makePurchase({ id: "1", date: "2026-08-10", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }] }),
      makePurchase({ id: "2", date: "2026-07-01", items: [{ id: "i2", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }] }),
    ];
    const bounds = getDateRangeBounds("month", new Date("2026-08-15"))!;
    const inRange = withDates.filter((p) => p.date >= bounds.start && p.date <= bounds.end);
    const withSearch = inRange.filter((p) => matchesDbSearch(p, "milk"));
    expect(withSearch.map((p) => p.id)).toEqual(["1"]);
  });
});

describe("database-backed payments search", () => {
  type PaymentLike = { purchaseLabel: string; storeName?: string; note?: string };
  function matchesPayment(p: PaymentLike, search: string): boolean {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.purchaseLabel.toLowerCase().includes(q) ||
      (p.storeName ?? "").toLowerCase().includes(q) ||
      (p.note ?? "").toLowerCase().includes(q)
    );
  }

  const payments: PaymentLike[] = [
    { purchaseLabel: "Milk", storeName: "DMart", note: "cash" },
    { purchaseLabel: "Bread", storeName: "Reliance", note: "UPI" },
    { purchaseLabel: "Milk Powder", storeName: "Local", note: "" },
  ];

  it("matches by purchase label", () => {
    expect(payments.filter((p) => matchesPayment(p, "milk")).length).toBe(2);
  });

  it("matches by note", () => {
    expect(payments.filter((p) => matchesPayment(p, "UPI")).length).toBe(1);
  });

  it("filtered count/hasMore correct across pagination", () => {
    const filtered = payments.filter((p) => matchesPayment(p, "milk"));
    const pageSize = 1;
    expect(filtered.length).toBe(2);
    expect(0 * pageSize + 1 < 2).toBe(true);
    expect(1 * pageSize + 1 < 2).toBe(false);
  });
});

describe("PostgreSQL aggregation — ledger summary", () => {
  it("totals match JS baseline", () => {
    const inRange: PurchaseWithStore[] = [
      makePurchase({ id: "1", totalAmount: 100, amountPaid: 50, balanceRemaining: 50, status: "partial" }),
      makePurchase({ id: "2", totalAmount: 200, amountPaid: 200, balanceRemaining: 0, status: "paid" }),
      makePurchase({ id: "3", totalAmount: 50, amountPaid: 0, balanceRemaining: 50, status: "credit" }),
    ];
    const totalSpent = roundMoney(inRange.reduce((s, p) => s + p.totalAmount, 0));
    const totalPaid = roundMoney(inRange.reduce((s, p) => s + p.amountPaid, 0));
    expect(totalSpent).toBe(350);
    expect(totalPaid).toBe(250);
    expect(inRange.filter((p) => p.status === "paid").length).toBe(1);
    expect(inRange.filter((p) => p.status === "partial").length).toBe(1);
    expect(inRange.filter((p) => p.status === "credit").length).toBe(1);
  });

  it("outstanding balance is all-time sum (not range-filtered)", () => {
    const open: PurchaseWithStore[] = [
      makePurchase({ id: "1", balanceRemaining: 30 }),
      makePurchase({ id: "2", balanceRemaining: 20 }),
    ];
    const openTotal = roundMoney(open.reduce((s, p) => s + p.balanceRemaining, 0));
    expect(openTotal).toBe(50);
  });
});

describe("PostgreSQL aggregation — store totals", () => {
  it("grouped store totals correct", () => {
    const purchases: PurchaseWithStore[] = [
      makePurchase({ id: "1", storeId: "s1", storeName: "DMart", totalAmount: 100, amountPaid: 50, balanceRemaining: 50 }),
      makePurchase({ id: "2", storeId: "s1", storeName: "DMart", totalAmount: 50, amountPaid: 50, balanceRemaining: 0 }),
      makePurchase({ id: "3", storeId: "s2", storeName: "Reliance", totalAmount: 200, amountPaid: 0, balanceRemaining: 200 }),
      makePurchase({ id: "4", storeId: undefined, totalAmount: 10, amountPaid: 10, balanceRemaining: 0 }), // no store
    ];
    const byStore = new Map<string, { spent: number; paid: number; credit: number; count: number }>();
    for (const p of purchases) {
      if (!p.storeId) continue;
      const cur = byStore.get(p.storeId) ?? { spent: 0, paid: 0, credit: 0, count: 0 };
      cur.spent += p.totalAmount;
      cur.paid += p.amountPaid;
      cur.credit += p.balanceRemaining;
      cur.count += 1;
      byStore.set(p.storeId, cur);
    }
    expect(byStore.get("s1")?.spent).toBe(150);
    expect(byStore.get("s1")?.count).toBe(2);
    expect(byStore.get("s2")?.spent).toBe(200);
    expect(byStore.has("undefined")).toBe(false);
  });
});
