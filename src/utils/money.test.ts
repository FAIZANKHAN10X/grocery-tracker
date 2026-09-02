import { describe, expect, it } from "vitest";
import {
  deriveStatus,
  normalizePurchaseItem,
  roundMoney,
  settlePurchase,
  sumItemPrices,
} from "./money";
import type { Purchase } from "@/types";

describe("roundMoney", () => {
  it("rounds to paise (2 decimals)", () => {
    expect(roundMoney(10)).toBe(10);
    expect(roundMoney(10.004)).toBe(10);
    expect(roundMoney(10.005)).toBe(10.01);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it("handles negative and large values", () => {
    // JS Math.round has asymmetric half-way for negatives (e.g. -5.555 -> -5.55)
    expect(roundMoney(-5.555)).toBe(-5.55);
    expect(roundMoney(999999.999)).toBe(1000000);
  });

  it("preserves zero", () => {
    expect(roundMoney(0)).toBe(0);
    // Math.round(-0 *100)/100 retains -0 in JS; both represent zero
    expect(roundMoney(-0) === 0).toBe(true);
  });
});

describe("deriveStatus", () => {
  it("credit when nothing paid", () => {
    expect(deriveStatus(100, 0)).toBe("credit");
    expect(deriveStatus(100, -1)).toBe("credit");
  });

  it("paid when amountPaid >= total", () => {
    expect(deriveStatus(100, 100)).toBe("paid");
    expect(deriveStatus(100, 101)).toBe("paid");
    expect(deriveStatus(0, 0)).toBe("credit"); // 0 paid -> credit per <=0 branch
  });

  it("partial for intermediate", () => {
    expect(deriveStatus(100, 50)).toBe("partial");
    expect(deriveStatus(100, 0.01)).toBe("partial");
    expect(deriveStatus(100, 99.99)).toBe("partial");
  });
});

describe("normalizePurchaseItem", () => {
  it("trims name and defaults quantity", () => {
    const item = normalizePurchaseItem({ name: "  Milk  ", price: 30, quantity: 0, unitPrice: 0 }, "id1");
    expect(item.name).toBe("Milk");
    expect(item.quantity).toBe(1);
  });

  it("derives unitPrice from price/quantity when unitPrice missing", () => {
    const item = normalizePurchaseItem({ name: "Rice", price: 100, quantity: 2, unitPrice: 0 }, "id2");
    expect(item.unitPrice).toBe(50);
    expect(item.price).toBe(100);
  });

  it("derives price from quantity * unitPrice when price missing", () => {
    const item = normalizePurchaseItem({ name: "Dal", price: 0, quantity: 2, unitPrice: 25 }, "id3");
    expect(item.price).toBe(50);
    expect(item.unitPrice).toBe(25);
  });

  it("rounds unitPrice and price to paise", () => {
    const item = normalizePurchaseItem({ name: "X", price: 10.005, quantity: 1, unitPrice: 0 }, "id4");
    // price is rounded first, then unitPrice derived
    expect(item.price).toBe(10.01);
  });

  it("handles decimals and preserves id", () => {
    const item = normalizePurchaseItem({ name: "Sugar", price: 45.5, quantity: 0.5, unitPrice: 91 }, "abc");
    expect(item.id).toBe("abc");
    expect(item.quantity).toBe(0.5);
  });
});

describe("sumItemPrices", () => {
  it("sums and rounds", () => {
    expect(sumItemPrices([{ price: 10.004 }, { price: 20.005 }])).toBe(30.01);
    expect(sumItemPrices([])).toBe(0);
  });

  it("tolerates floating error", () => {
    expect(sumItemPrices([{ price: 0.1 }, { price: 0.2 }])).toBe(0.3);
  });
});

describe("settlePurchase", () => {
  function purchase(overrides: Partial<Purchase> = {}): Purchase {
    return {
      id: "p1",
      date: "2026-08-10",
      items: [
        { id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 },
        { id: "i2", name: "Bread", quantity: 1, unitPrice: 20, price: 20 },
      ],
      totalAmount: 999, // intentionally wrong — settlePurchase must recompute
      amountPaid: 20,
      balanceRemaining: 999,
      status: "credit",
      createdAt: "2026-08-10T00:00:00.000Z",
      ...overrides,
    };
  }

  it("recomputes totalAmount from items and clamps paid/balance", () => {
    const settled = settlePurchase(purchase({ amountPaid: 20 }));
    expect(settled.totalAmount).toBe(50);
    expect(settled.amountPaid).toBe(20);
    expect(settled.balanceRemaining).toBe(30);
    expect(settled.status).toBe("partial");
  });

  it("marks paid when amountPaid >= total", () => {
    const settled = settlePurchase(purchase({ amountPaid: 50 }));
    expect(settled.status).toBe("paid");
    expect(settled.balanceRemaining).toBe(0);
  });

  it("marks credit when nothing paid", () => {
    const settled = settlePurchase(purchase({ amountPaid: 0 }));
    expect(settled.status).toBe("credit");
    expect(settled.balanceRemaining).toBe(50);
  });

  it("normalizes items (trims names, rounds)", () => {
    const settled = settlePurchase(
      purchase({
        items: [{ id: "i1", name: "  milk  ", quantity: 0, unitPrice: 0, price: 10.005 }],
        amountPaid: 0,
      }),
    );
    expect(settled.items[0]!.name).toBe("milk");
    expect(settled.totalAmount).toBe(10.01);
  });

  it("recomputes balance as total - paid (never negative)", () => {
    const settled = settlePurchase(purchase({ amountPaid: 999 }));
    expect(settled.balanceRemaining).toBe(0);
  });

  it("handles single-item purchase correctly", () => {
    const settled = settlePurchase(
      purchase({
        items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 15.5, price: 15.5 }],
        amountPaid: 15.5,
      }),
    );
    expect(settled.totalAmount).toBe(15.5);
    expect(settled.status).toBe("paid");
  });
});
