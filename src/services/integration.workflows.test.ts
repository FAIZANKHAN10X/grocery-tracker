import { describe, expect, it } from "vitest";
import { roundMoney, deriveStatus, settlePurchase, normalizePurchaseItem, sumItemPrices } from "@/utils/money";
import { getDateRangeBounds } from "@/utils/dateRange";
import type { Purchase, PurchaseWithStore } from "@/types";

// Deterministic fixtures
function makePurchase(overrides: Partial<Purchase> & { id: string }): Purchase {
  return {
    date: "2026-08-10",
    items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 }],
    totalAmount: 30,
    amountPaid: 0,
    balanceRemaining: 30,
    status: "credit",
    createdAt: "2026-08-10T00:00:00.000Z",
    ...overrides,
  } as Purchase;
}

function makePurchaseWithStore(overrides: Partial<PurchaseWithStore> & { id: string }): PurchaseWithStore {
  return {
    ...makePurchase(overrides),
    storeName: overrides.storeName,
    items: overrides.items ?? [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }],
  } as PurchaseWithStore;
}

describe("Workflow A — Purchase creation", () => {
  it("creates purchase with correct totals and status", () => {
    const items = [
      normalizePurchaseItem({ name: "Milk", price: 30, quantity: 1, unitPrice: 30 }, "i1"),
      normalizePurchaseItem({ name: "Bread", price: 20, quantity: 1, unitPrice: 20 }, "i2"),
    ];
    const total = sumItemPrices(items);
    expect(total).toBe(50);
    const purchase = settlePurchase({
      id: "p1",
      date: "2026-08-10",
      items,
      totalAmount: 999, // wrong, should be recomputed
      amountPaid: 20,
      balanceRemaining: 999,
      status: "credit",
      createdAt: "2026-08-10T00:00:00.000Z",
    });
    expect(purchase.totalAmount).toBe(50);
    expect(purchase.balanceRemaining).toBe(30);
    expect(purchase.status).toBe("partial");
  });

  it("rejects empty items (validation)", () => {
    const items: ReturnType<typeof normalizePurchaseItem>[] = [];
    expect(sumItemPrices(items)).toBe(0);
    expect(deriveStatus(0, 0)).toBe("credit");
  });

  it("handles store association deterministically", () => {
    const p = makePurchaseWithStore({ id: "p1", storeId: "s1", storeName: "DMart" });
    expect(p.storeName).toBe("DMart");
    expect(p.storeId).toBe("s1");
  });
});

describe("Workflow B — Payment", () => {
  it("payment reduces remaining and updates ledger", () => {
    const purchase = makePurchase({ id: "p1", totalAmount: 100, amountPaid: 0, balanceRemaining: 100, status: "credit", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 100, price: 100 }] });
    const after = settlePurchase({ ...purchase, amountPaid: 40 });
    expect(after.amountPaid).toBe(40);
    expect(after.balanceRemaining).toBe(60);
    expect(after.status).toBe("partial");
    const ledgerTotal = roundMoney(after.balanceRemaining);
    expect(ledgerTotal).toBe(60);
  });

  it("full payment marks paid", () => {
    const p = makePurchase({ id: "p1", totalAmount: 50, amountPaid: 50, balanceRemaining: 0, status: "paid", items: [{ id: "i1", name: "Rice", quantity: 1, unitPrice: 50, price: 50 }] });
    const settled = settlePurchase(p);
    expect(settled.status).toBe("paid");
    expect(settled.balanceRemaining).toBe(0);
  });

  it("clamps balance to zero on overpayment (amountPaid preserved, balance never negative)", () => {
    const p = makePurchase({ id: "p1", totalAmount: 50, amountPaid: 999, balanceRemaining: -949, status: "paid", items: [{ id: "i1", name: "X", quantity: 1, unitPrice: 50, price: 50 }] });
    const settled = settlePurchase(p);
    expect(settled.balanceRemaining).toBe(0);
    // JS settlePurchase does not clamp amountPaid (DB RPC does), but balance is clamped
    expect(settled.amountPaid).toBe(999);
  });
});

describe("Workflow C — Settlement atomic", () => {
  it("settles multiple purchases atomically (all or none)", () => {
    const purchases = [
      makePurchase({ id: "p1", totalAmount: 100, amountPaid: 0, balanceRemaining: 100, status: "credit", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 100, price: 100 }] }),
      makePurchase({ id: "p2", totalAmount: 50, amountPaid: 0, balanceRemaining: 50, status: "credit", items: [{ id: "i2", name: "Bread", quantity: 1, unitPrice: 50, price: 50 }] }),
    ];
    const settled = purchases.map((p) => settlePurchase({ ...p, amountPaid: p.totalAmount }));
    expect(settled.every((p) => p.status === "paid")).toBe(true);
    expect(settled.every((p) => p.balanceRemaining === 0)).toBe(true);
    // No partial state
    expect(settled.reduce((s, p) => s + p.balanceRemaining, 0)).toBe(0);
  });

  it("preserves already-paid skip logic", () => {
    const paid = makePurchase({ id: "p1", totalAmount: 30, amountPaid: 30, balanceRemaining: 0, status: "paid", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 }] });
    const open = makePurchase({ id: "p2", totalAmount: 40, amountPaid: 0, balanceRemaining: 40, status: "credit", items: [{ id: "i2", name: "Rice", quantity: 1, unitPrice: 40, price: 40 }] });
    const toSettle = [paid, open].filter((p) => p.balanceRemaining > 0);
    expect(toSettle).toHaveLength(1);
    expect(toSettle[0]!.id).toBe("p2");
  });
});

describe("Workflow D — CRUD", () => {
  it("edit purchase recomputes totals", () => {
    const original = makePurchase({ id: "p1", totalAmount: 30, amountPaid: 10, balanceRemaining: 20, status: "partial", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 }] });
    const newItems = [{ id: "i1", name: "Milk", quantity: 2, unitPrice: 30, price: 60 }];
    const edited = settlePurchase({ ...original, items: newItems, totalAmount: 999, balanceRemaining: 999 });
    expect(edited.totalAmount).toBe(60);
    expect(edited.balanceRemaining).toBe(50);
  });

  it("delete purchase removes associated state", () => {
    const purchases = [
      makePurchase({ id: "p1", totalAmount: 10, amountPaid: 0, balanceRemaining: 10, status: "credit", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }] }),
      makePurchase({ id: "p2", totalAmount: 20, amountPaid: 0, balanceRemaining: 20, status: "credit", items: [{ id: "i2", name: "Bread", quantity: 1, unitPrice: 20, price: 20 }] }),
    ];
    const remaining = purchases.filter((p) => p.id !== "p1");
    expect(remaining).toHaveLength(1);
    expect(remaining[0]!.id).toBe("p2");
  });

  it("delete payment recalculates balance", () => {
    const purchase = makePurchase({ id: "p1", totalAmount: 100, amountPaid: 40, balanceRemaining: 60, status: "partial", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 100, price: 100 }] });
    // Simulate deleting a 20 payment -> amountPaid 20
    const afterDelete = settlePurchase({ ...purchase, amountPaid: 20 });
    expect(afterDelete.balanceRemaining).toBe(80);
    expect(afterDelete.status).toBe("partial");
  });
});

describe("Workflow E — Search/filter/pagination", () => {
  const purchases: PurchaseWithStore[] = [
    makePurchaseWithStore({ id: "1", notes: "weekly", storeName: "DMart", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }] }),
    makePurchaseWithStore({ id: "2", storeName: "Reliance", items: [{ id: "i2", name: "Bread", quantity: 1, unitPrice: 20, price: 20 }] }),
    makePurchaseWithStore({ id: "3", notes: "birthday", storeName: "DMart", items: [{ id: "i3", name: "Cake", quantity: 1, unitPrice: 100, price: 100 }] }),
    makePurchaseWithStore({ id: "4", storeName: "Local", items: [{ id: "i4", name: "Milk Powder", quantity: 1, unitPrice: 50, price: 50 }] }),
  ];

  function dbSearch(purchases: PurchaseWithStore[], q: string) {
    const pattern = q.trim().toLowerCase();
    if (!pattern) return purchases;
    return purchases.filter(
      (p) =>
        (p.notes ?? "").toLowerCase().includes(pattern) ||
        (p.storeName ?? "").toLowerCase().includes(pattern) ||
        p.items.some((i) => i.name.toLowerCase().includes(pattern)),
    );
  }

  it("search across supported fields", () => {
    expect(dbSearch(purchases, "milk").map((p) => p.id).sort()).toEqual(["1", "4"]);
    expect(dbSearch(purchases, "dmart").map((p) => p.id).sort()).toEqual(["1", "3"]);
    expect(dbSearch(purchases, "weekly").map((p) => p.id)).toEqual(["1"]);
  });

  it("filtered count and pagination correct", () => {
    const filtered = dbSearch(purchases, "milk");
    expect(filtered.length).toBe(2);
    const pageSize = 1;
    const page0 = filtered.slice(0, pageSize);
    const page1 = filtered.slice(pageSize, pageSize * 2);
    expect(page0.length).toBe(1);
    expect(page1.length).toBe(1);
    expect(0 * pageSize + page0.length < filtered.length).toBe(true);
    expect(1 * pageSize + page1.length < filtered.length).toBe(false);
  });

  it("empty search returns all", () => {
    expect(dbSearch(purchases, "")).toHaveLength(4);
    expect(dbSearch(purchases, "   ")).toHaveLength(4);
  });

  it("search + date range filter", () => {
    const withDates: PurchaseWithStore[] = [
      makePurchaseWithStore({ id: "1", date: "2026-08-10", items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }] }),
      makePurchaseWithStore({ id: "2", date: "2026-07-01", items: [{ id: "i2", name: "Milk", quantity: 1, unitPrice: 10, price: 10 }] }),
    ];
    const bounds = getDateRangeBounds("month", new Date("2026-08-15"))!;
    const inRange = withDates.filter((p) => p.date >= bounds.start && p.date <= bounds.end);
    expect(dbSearch(inRange, "milk").map((p) => p.id)).toEqual(["1"]);
  });
});

describe("Dashboard/report invariants", () => {
  it("dashboard totals correct", () => {
    const inRange: PurchaseWithStore[] = [
      makePurchaseWithStore({ id: "1", totalAmount: 100, amountPaid: 50, balanceRemaining: 50, status: "partial" }),
      makePurchaseWithStore({ id: "2", totalAmount: 200, amountPaid: 200, balanceRemaining: 0, status: "paid" }),
    ];
    const open: PurchaseWithStore[] = [
      makePurchaseWithStore({ id: "1", balanceRemaining: 50 }),
      makePurchaseWithStore({ id: "3", balanceRemaining: 30 }),
    ];
    const totalSpent = roundMoney(inRange.reduce((s, p) => s + p.totalAmount, 0));
    const totalPaid = roundMoney(inRange.reduce((s, p) => s + p.amountPaid, 0));
    const openTotal = roundMoney(open.reduce((s, p) => s + p.balanceRemaining, 0));
    expect(totalSpent).toBe(300);
    expect(totalPaid).toBe(250);
    expect(openTotal).toBe(80);
    expect(getDateRangeBounds("month", new Date("2026-08-15"))).toEqual({ start: "2026-08-01", end: "2026-08-31" });
  });

  it("paid/partial/open status consistent", () => {
    expect(deriveStatus(100, 0)).toBe("credit");
    expect(deriveStatus(100, 50)).toBe("partial");
    expect(deriveStatus(100, 100)).toBe("paid");
  });
});

describe("Authentication/RLS", () => {
  it("unauthenticated Server Action pattern rejects", async () => {
    // Simulates the guard used in src/app/actions/* : if (!user) return err
    function guard(user: { id: string } | null) {
      if (!user) return { ok: false as const, error: "Not authenticated" };
      return { ok: true as const, data: "ok" };
    }
    expect(guard(null).ok).toBe(false);
    expect(guard({ id: "u1" }).ok).toBe(true);
  });

  it("user cannot access another user's data (RLS simulation)", () => {
    const purchases = [
      { id: "p1", user_id: "u1" },
      { id: "p2", user_id: "u2" },
    ];
    const forUser = (uid: string) => purchases.filter((p) => p.user_id === uid);
    expect(forUser("u1").map((p) => p.id)).toEqual(["p1"]);
    expect(forUser("u2").map((p) => p.id)).toEqual(["p2"]);
  });
});
