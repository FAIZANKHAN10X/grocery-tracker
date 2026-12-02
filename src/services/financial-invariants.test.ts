import { describe, expect, it } from "vitest";
import {
  deriveStatus,
  normalizePurchaseItem,
  roundMoney,
  settlePurchase,
  sumItemPrices,
} from "@/utils/money";
import type { Purchase } from "@/types";

/**
 * Synthetic golden fixtures for the v3.1 modernization.
 * These are not real records. They lock the arithmetic contract that
 * dashboard/report/ledger/store totals must preserve across phases.
 */

type Fixture = {
  id: string;
  storeId: string;
  storeName: string;
  date: string;
  items: { name: string; quantity: number; unitPrice: number }[];
  amountPaid: number;
};

const FIXTURES: Fixture[] = [
  {
    id: "p1",
    storeId: "s1",
    storeName: "DMart",
    date: "2026-08-01",
    items: [
      { name: "Milk", quantity: 2, unitPrice: 30 },
      { name: "Bread", quantity: 1, unitPrice: 20 },
    ],
    amountPaid: 30,
  },
  {
    id: "p2",
    storeId: "s1",
    storeName: "DMart",
    date: "2026-08-05",
    items: [{ name: "Rice", quantity: 1, unitPrice: 200 }],
    amountPaid: 200,
  },
  {
    id: "p3",
    storeId: "s2",
    storeName: "Local Mart",
    date: "2026-08-10",
    items: [{ name: "Oil", quantity: 1, unitPrice: 150 }],
    amountPaid: 0,
  },
  {
    id: "p4",
    storeId: "s2",
    storeName: "Local Mart",
    date: "2026-08-15",
    items: [{ name: "Sugar", quantity: 2, unitPrice: 40 }],
    amountPaid: 40,
  },
  {
    id: "p5",
    storeId: "s1",
    storeName: "DMart",
    date: "2026-08-20",
    items: [{ name: "Eggs", quantity: 1, unitPrice: 60 }],
    amountPaid: 60,
  },
];

function build(fixture: Fixture): Purchase {
  const items = fixture.items.map((item, index) =>
    normalizePurchaseItem(
      {
        name: item.name,
        price: item.quantity * item.unitPrice,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      },
      `${fixture.id}-i${index + 1}`,
    ),
  );

  return settlePurchase({
    id: fixture.id,
    date: fixture.date,
    items,
    totalAmount: 0,
    amountPaid: fixture.amountPaid,
    balanceRemaining: 0,
    status: "credit",
    createdAt: `${fixture.date}T00:00:00.000Z`,
  });
}

function summary(purchases: Purchase[]) {
  const totalSpent = roundMoney(
    purchases.reduce((sum, purchase) => sum + purchase.totalAmount, 0),
  );
  const totalPaid = roundMoney(
    purchases.reduce((sum, purchase) => sum + purchase.amountPaid, 0),
  );
  const openBalances = roundMoney(
    purchases.reduce((sum, purchase) => sum + purchase.balanceRemaining, 0),
  );

  return {
    totalSpent,
    totalPaid,
    openBalances,
    purchaseCount: purchases.length,
    paidCount: purchases.filter((purchase) => purchase.status === "paid").length,
    partialCount: purchases.filter((purchase) => purchase.status === "partial")
      .length,
    creditCount: purchases.filter((purchase) => purchase.status === "credit")
      .length,
  };
}

describe("Financial golden invariants (synthetic fixtures)", () => {
  const purchases = FIXTURES.map(build);

  it("locks per-purchase totals, paid amounts, balances, and statuses", () => {
    expect(
      purchases.map((purchase) => ({
        id: purchase.id,
        totalAmount: purchase.totalAmount,
        amountPaid: purchase.amountPaid,
        balanceRemaining: purchase.balanceRemaining,
        status: purchase.status,
      })),
    ).toEqual([
      {
        id: "p1",
        totalAmount: 80,
        amountPaid: 30,
        balanceRemaining: 50,
        status: "partial",
      },
      {
        id: "p2",
        totalAmount: 200,
        amountPaid: 200,
        balanceRemaining: 0,
        status: "paid",
      },
      {
        id: "p3",
        totalAmount: 150,
        amountPaid: 0,
        balanceRemaining: 150,
        status: "credit",
      },
      {
        id: "p4",
        totalAmount: 80,
        amountPaid: 40,
        balanceRemaining: 40,
        status: "partial",
      },
      {
        id: "p5",
        totalAmount: 60,
        amountPaid: 60,
        balanceRemaining: 0,
        status: "paid",
      },
    ]);
  });

  it("locks dashboard/report/ledger summary totals", () => {
    expect(summary(purchases)).toEqual({
      totalSpent: 570,
      totalPaid: 330,
      openBalances: 240,
      purchaseCount: 5,
      paidCount: 2,
      partialCount: 2,
      creditCount: 1,
    });
  });

  it("locks per-store spend, paid, credit, and counts", () => {
    const byStore = new Map<
      string,
      { spent: number; paid: number; credit: number; count: number }
    >();

    for (const purchase of purchases) {
      const fixture = FIXTURES.find((item) => item.id === purchase.id)!;
      const current = byStore.get(fixture.storeId) ?? {
        spent: 0,
        paid: 0,
        credit: 0,
        count: 0,
      };
      current.spent += purchase.totalAmount;
      current.paid += purchase.amountPaid;
      current.credit += purchase.balanceRemaining;
      current.count += 1;
      byStore.set(fixture.storeId, current);
    }

    expect(
      [...byStore.entries()].map(([storeId, value]) => ({
        storeId,
        spent: roundMoney(value.spent),
        paid: roundMoney(value.paid),
        credit: roundMoney(value.credit),
        count: value.count,
      })),
    ).toEqual([
      { storeId: "s1", spent: 340, paid: 290, credit: 50, count: 3 },
      { storeId: "s2", spent: 230, paid: 40, credit: 190, count: 2 },
    ]);
  });

  it("reconciles paid + balance to total for non-overpaid purchases", () => {
    for (const purchase of purchases) {
      expect(
        roundMoney(purchase.amountPaid + purchase.balanceRemaining),
      ).toBe(purchase.totalAmount);
    }
  });

  it("keeps overpayment balance clamped and amountPaid preserved", () => {
    const items = [
      normalizePurchaseItem(
        { name: "Overpaid", price: 50, quantity: 1, unitPrice: 50 },
        "p6-i1",
      ),
    ];
    const overpaid = settlePurchase({
      id: "p6",
      date: "2026-08-25",
      items,
      totalAmount: 50,
      amountPaid: 60,
      balanceRemaining: 0,
      status: "paid",
      createdAt: "2026-08-25T00:00:00.000Z",
    });

    expect(sumItemPrices(items)).toBe(50);
    expect(overpaid.balanceRemaining).toBe(0);
    expect(overpaid.amountPaid).toBe(60);
    expect(deriveStatus(overpaid.totalAmount, overpaid.amountPaid)).toBe("paid");
  });
});
