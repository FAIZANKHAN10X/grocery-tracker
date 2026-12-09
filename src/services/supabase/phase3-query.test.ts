import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PurchaseWithStore } from "@/types";
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import {
  buildSummary,
  resolveLedgerPage,
  summarizeLedgerSelection,
  sumOpenBalances,
  topStoresBySpend,
  topStoresFromSpendRows,
  type OpenBalanceRow,
  type StoreSpendRowDb,
} from "./ledger-aggregates";
import {
  buildLedgerOpenData,
  getLedgerOpenData,
  getPurchases,
  getPurchaseDetail,
  updatePurchase,
} from "./purchases";
import { getPayments } from "./payments";
import { settlePurchases } from "./ledger";
import type { DbPurchase } from "./mappers";
import { chunkIds, fetchAllPages } from "./paginate";

function makePurchase(
  overrides: Partial<PurchaseWithStore> & { id: string },
): PurchaseWithStore {
  return {
    date: "2026-08-10",
    items: [{ id: "i1", name: "Milk", quantity: 1, unitPrice: 30, price: 30 }],
    totalAmount: 30,
    amountPaid: 0,
    balanceRemaining: 30,
    status: "credit",
    createdAt: "2026-08-10T00:00:00.000Z",
    ...overrides,
  } as PurchaseWithStore;
}

function makeDbPurchase(
  id: string,
  overrides: Partial<DbPurchase> = {},
): DbPurchase {
  return {
    id,
    store_id: "s1",
    purchase_date: "2026-08-10",
    total_amount: 100,
    amount_paid: 40,
    balance_remaining: 60,
    receipt_number: null,
    notes: null,
    created_at: "2026-08-10T00:00:00.000Z",
    updated_at: "2026-08-10T00:00:00.000Z",
    purchase_items: [{ id: `i-${id}`, purchase_id: id, name: "Milk" }],
    stores: { id: "s1", name: "DMart" },
    ...overrides,
  };
}

describe("ledger open payload — paginated display, global selection", () => {
  const rows = Array.from({ length: 250 }, (_, index) =>
    makeDbPurchase(`p${index}`, {
      balance_remaining: 100 - index * 0.1,
    }),
  );
  const balanceRows: OpenBalanceRow[] = rows.map((row) => ({
    id: row.id,
    balance_remaining: row.balance_remaining,
  }));

  it("returns the requested page while keeping every balance for totals and selection", () => {
    const data = buildLedgerOpenData(rows, balanceRows, {
      page: 0,
      pageSize: 100,
    });

    expect(data.items).toHaveLength(100);
    expect(data.items[0].id).toBe("p0");
    expect(data.balances).toHaveLength(250);
    expect(data.openCount).toBe(250);
    expect(data.page).toBe(0);
    expect(data.hasMore).toBe(true);
    expect(data.totalOwing).toBe(
      roundMoney(
        balanceRows.reduce(
          (sum, row) => sum + Number(row.balance_remaining),
          0,
        ),
      ),
    );
  });

  it("makes the final page and every purchase individually reachable", () => {
    const lastPage = buildLedgerOpenData(rows, balanceRows, {
      page: 2,
      pageSize: 100,
    });

    expect(lastPage.items).toHaveLength(50);
    expect(lastPage.items[0].id).toBe("p200");
    expect(lastPage.page).toBe(2);
    expect(lastPage.hasMore).toBe(false);
    // Every page together covers every open id exactly once.
    const allIds = [0, 1, 2].flatMap((page) =>
      buildLedgerOpenData(rows, balanceRows, {
        page,
        pageSize: 100,
      }).items.map((item) => item.id),
    );
    expect(new Set(allIds).size).toBe(250);
    expect(allIds).toHaveLength(250);
  });

  it("clamps an out-of-range page instead of returning an empty ledger", () => {
    const data = buildLedgerOpenData(rows, balanceRows, {
      page: 99,
      pageSize: 100,
    });

    expect(data.page).toBe(2);
    expect(data.items).toHaveLength(50);
  });

  it("handles an empty ledger", () => {
    const data = buildLedgerOpenData([], [], { page: 0, pageSize: 200 });

    expect(data.items).toEqual([]);
    expect(data.balances).toEqual([]);
    expect(data.openCount).toBe(0);
    expect(data.totalOwing).toBe(0);
    expect(data.page).toBe(0);
    expect(data.hasMore).toBe(false);
  });

  it("does not display a stale row that is absent from the balance snapshot", () => {
    const data = buildLedgerOpenData(
      [makeDbPurchase("p0"), makeDbPurchase("deleted")],
      balanceRows.slice(0, 2),
      { page: 0, pageSize: 20 },
    );

    // Only rows present in the authoritative balance snapshot are shown.
    expect(data.items.map((item) => item.id)).toEqual(["p0"]);
    expect(data.items.some((item) => item.id === "deleted")).toBe(false);
  });

  it("sums balances with money rounding, including partial payments", () => {
    const balances = [
      { id: "p1", balanceRemaining: 0.1 },
      { id: "p2", balanceRemaining: 0.2 },
      { id: "p3", balanceRemaining: 19.9 },
    ];
    expect(sumOpenBalances(balances)).toBe(20.2);
  });
});

describe("resolveLedgerPage", () => {
  it("keeps pages deterministic and bounded", () => {
    expect(resolveLedgerPage(0, 0, 20)).toMatchObject({
      page: 0,
      pageSize: 20,
      from: 0,
      to: 19,
      pageCount: 1,
      hasMore: false,
    });
    expect(resolveLedgerPage(2500, 124, 20)).toMatchObject({
      page: 124,
      from: 2480,
      to: 2499,
      pageCount: 125,
      hasMore: false,
    });
    expect(resolveLedgerPage(2500, 999, 20)).toMatchObject({
      page: 124,
      from: 2480,
      to: 2499,
      hasMore: false,
    });
    expect(resolveLedgerPage(2500, -5, 0)).toMatchObject({
      page: 0,
      pageSize: 1,
      from: 0,
      to: 0,
      hasMore: true,
    });
    expect(resolveLedgerPage(2500, 0, 10_000).pageSize).toBe(100);
  });
});

describe("ledger selection across pages", () => {
  const balances = Array.from({ length: 250 }, (_, index) => ({
    id: `p${index}`,
    balanceRemaining: 100 - index * 0.1,
  }));
  const pageIds = (page: number, pageSize: number) =>
    balances
      .slice(page * pageSize, page * pageSize + pageSize)
      .map((row) => row.id);

  it("keeps page selections while moving between pages", () => {
    const first = summarizeLedgerSelection(
      balances,
      new Set(pageIds(0, 100)),
      pageIds(0, 100),
    );
    expect(first.selectedCount).toBe(100);
    expect(first.selectedOnPage).toBe(100);
    expect(first.allSelected).toBe(false);

    const second = summarizeLedgerSelection(
      balances,
      new Set([...pageIds(0, 100), ...pageIds(1, 100)]),
      pageIds(1, 100),
    );
    expect(second.selectedCount).toBe(200);
    expect(second.selectedOnPage).toBe(100);
    expect(second.allSelected).toBe(false);

    const all = summarizeLedgerSelection(
      balances,
      new Set(balances.map((row) => row.id)),
      pageIds(2, 100),
    );
    expect(all.selectedCount).toBe(250);
    expect(all.selectedOnPage).toBe(50);
    expect(all.allSelected).toBe(true);
    expect(all.totalDue).toBe(sumOpenBalances(balances));
  });

  it("drops a selected trip that is no longer open and uses the latest balance", () => {
    const selected = new Set(["p0", "p1", "already-paid"]);
    const latest = [
      { id: "p0", balanceRemaining: 10 },
      { id: "p1", balanceRemaining: 25.5 },
    ];

    const summary = summarizeLedgerSelection(latest, selected, ["p0", "p1"]);

    expect(summary.selectedBalances.map((row) => row.id)).toEqual([
      "p0",
      "p1",
    ]);
    expect(summary.selectedCount).toBe(2);
    expect(summary.totalDue).toBe(35.5);
    expect(summary.allSelected).toBe(true);
  });

  it("does not treat an empty balance set as fully selected", () => {
    const summary = summarizeLedgerSelection([], new Set(["stale"]), []);

    expect(summary.selectedCount).toBe(0);
    expect(summary.totalDue).toBe(0);
    expect(summary.allSelected).toBe(false);
    expect(summary.selectedOnPage).toBe(0);
  });
});

describe("ledger pagination — representative dataset sizes", () => {
  for (const size of [0, 200, 201, 999, 1000, 1001, 2500]) {
    it(`reaches every open trip and keeps the total exact for ${size}`, () => {
      const rows = Array.from({ length: size }, (_, index) =>
        makeDbPurchase(`p${index}`, {
          balance_remaining: 1 + (index % 97) * 0.1,
        }),
      );
      const balanceRows: OpenBalanceRow[] = rows.map((row) => ({
        id: row.id,
        balance_remaining: row.balance_remaining,
      }));
      const expectedTotal = roundMoney(
        balanceRows.reduce(
          (sum, row) => sum + Number(row.balance_remaining),
          0,
        ),
      );
      const pageSize = 100;
      const pageCount = Math.max(1, Math.ceil(size / pageSize));
      const seen: string[] = [];

      for (let page = 0; page < pageCount; page += 1) {
        const data = buildLedgerOpenData(rows, balanceRows, { page, pageSize });
        expect(data.totalOwing).toBe(expectedTotal);
        expect(data.openCount).toBe(size);
        expect(data.page).toBe(page);
        expect(data.hasMore).toBe(page < pageCount - 1);
        seen.push(...data.items.map((item) => item.id));
      }

      expect(seen).toHaveLength(size);
      expect(new Set(seen).size).toBe(size);
      expect(seen).toEqual(rows.map((row) => row.id));
    });
  }
});

describe("financial equivalence — full rows vs lightweight projections", () => {
  const purchases: PurchaseWithStore[] = [
    makePurchase({
      id: "p1",
      storeId: "s1",
      storeName: "DMart",
      totalAmount: 100,
      amountPaid: 50,
      balanceRemaining: 50,
      status: "partial",
      date: "2026-08-10",
    }),
    makePurchase({
      id: "p2",
      storeId: "s1",
      storeName: "DMart",
      totalAmount: 200,
      amountPaid: 200,
      balanceRemaining: 0,
      status: "paid",
      date: "2026-08-11",
    }),
    makePurchase({
      id: "p3",
      storeId: "s2",
      storeName: "Reliance",
      totalAmount: 80,
      amountPaid: 0,
      balanceRemaining: 80,
      status: "credit",
      date: "2026-08-12",
    }),
    makePurchase({
      id: "p4",
      storeId: undefined,
      storeName: undefined,
      totalAmount: 40,
      amountPaid: 40,
      balanceRemaining: 0,
      status: "paid",
      date: "2026-08-13",
    }),
  ];

  it("top stores from the lightweight range projection match full-row grouping", () => {
    const lightweight: StoreSpendRowDb[] = purchases.map((purchase) => ({
      store_id: purchase.storeId ?? null,
      total_amount: purchase.totalAmount,
      balance_remaining: purchase.balanceRemaining,
      stores: purchase.storeId
        ? { id: purchase.storeId, name: purchase.storeName ?? "Unknown" }
        : null,
    }));

    expect(topStoresFromSpendRows(lightweight, 5)).toEqual(
      topStoresBySpend(purchases, 5),
    );
  });

  it("summary totals, status counts and open total match the previous JS rules", () => {
    const open = purchases.filter((p) => p.balanceRemaining > 0);
    const openTotal = roundMoney(
      open.reduce((sum, p) => sum + p.balanceRemaining, 0),
    );
    const summary = buildSummary(purchases, openTotal, 2);

    expect(summary).toEqual({
      totalSpent: 420,
      totalPaid: 290,
      totalCredit: 130,
      openBalances: 130,
      purchaseCount: 4,
      storeCount: 2,
      paidCount: 2,
      partialCount: 1,
      creditCount: 1,
    });
  });

  it("date-range filtering keeps the same totals and store ranking", () => {
    const bounds = getDateRangeBounds("week", new Date("2026-08-13T12:00:00"))!;
    const inRange = purchases.filter(
      (purchase) =>
        purchase.date >= bounds.start && purchase.date <= bounds.end,
    );
    const openTotal = roundMoney(
      purchases
        .filter((purchase) => purchase.balanceRemaining > 0)
        .reduce((sum, purchase) => sum + purchase.balanceRemaining, 0),
    );

    const summary = buildSummary(inRange, openTotal, 2);
    expect(summary.purchaseCount).toBe(inRange.length);
    expect(summary.totalSpent).toBe(
      roundMoney(inRange.reduce((sum, p) => sum + p.totalAmount, 0)),
    );

    const lightweight: StoreSpendRowDb[] = inRange.map((purchase) => ({
      store_id: purchase.storeId ?? null,
      total_amount: purchase.totalAmount,
      balance_remaining: purchase.balanceRemaining,
      stores: purchase.storeId
        ? { id: purchase.storeId, name: purchase.storeName ?? "Unknown" }
        : null,
    }));
    expect(topStoresFromSpendRows(lightweight, 5)).toEqual(
      topStoresBySpend(inRange, 5),
    );
  });
});

type QueryResult = {
  data: unknown;
  error: { message: string } | null;
  count?: number | null;
};

/**
 * Minimal PostgREST query double: honours `range()`, `in("id", ...)` and the
 * exact `count`, so `fetchAllPages` is exercised as it is in production.
 */
function rangeQuery<T>(
  rows: T[],
  error: { message: string } | null = null,
  idOf?: (row: T) => string,
): Record<string, unknown> {
  let from = 0;
  let to = 999;
  let ids: string[] | null = null;
  const q: Record<string, unknown> = {};
  const chain = () => q;
  q.select = chain;
  q.eq = chain;
  q.gt = chain;
  q.gte = chain;
  q.lte = chain;
  q.order = chain;
  q.limit = chain;
  q.in = (column: string, values: unknown) => {
    if (column === "id" && idOf) ids = values as string[];
    return q;
  };
  q.range = (nextFrom: number, nextTo: number) => {
    from = nextFrom;
    to = nextTo;
    return q;
  };
  q.then = (
    onFulfilled: (value: QueryResult) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ) => {
    const filtered = ids && idOf ? rows.filter((row) => ids!.includes(idOf(row))) : rows;
    return Promise.resolve({
      data: filtered.slice(from, to + 1),
      error,
      count: filtered.length,
    }).then(onFulfilled, onRejected);
  };
  return q;
}

function ledgerClient({
  rows,
  balances,
  rowsError = null,
  balancesError = null,
}: {
  rows: DbPurchase[];
  balances: OpenBalanceRow[];
  rowsError?: { message: string } | null;
  balancesError?: { message: string } | null;
}): SupabaseClient {
  return {
    from: () => ({
      select: (columns: string) =>
        columns.includes("id, balance_remaining")
          ? rangeQuery(balances, balancesError, (row) => row.id)
          : rangeQuery(rows, rowsError, (row) => row.id),
    }),
  } as unknown as SupabaseClient;
}

describe("getLedgerOpenData", () => {
  const rows = Array.from({ length: 5 }, (_, index) =>
    makeDbPurchase(`p${index}`, { balance_remaining: 10 + index }),
  );
  const balances: OpenBalanceRow[] = rows.map((row) => ({
    id: row.id,
    balance_remaining: row.balance_remaining,
  }));

  it("returns the requested page and global totals", async () => {
    const result = await getLedgerOpenData(
      { range: "all" },
      { page: 0, pageSize: 2 },
      ledgerClient({ rows, balances }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.items.map((item) => item.id)).toEqual(["p0", "p1"]);
    expect(result.data.openCount).toBe(5);
    expect(result.data.page).toBe(0);
    expect(result.data.hasMore).toBe(true);
    expect(result.data.totalOwing).toBe(60);
  });

  it("returns later pages from the same complete balance set", async () => {
    const result = await getLedgerOpenData(
      {},
      { page: 1, pageSize: 2 },
      ledgerClient({ rows, balances }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.items.map((item) => item.id)).toEqual(["p2", "p3"]);
    expect(result.data.openCount).toBe(5);
    expect(result.data.hasMore).toBe(true);
  });

  it("clamps past the final page", async () => {
    const result = await getLedgerOpenData(
      {},
      { page: 99, pageSize: 2 },
      ledgerClient({ rows, balances }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.page).toBe(2);
    expect(result.data.items.map((item) => item.id)).toEqual(["p4"]);
    expect(result.data.hasMore).toBe(false);
  });

  it("surfaces a balance-query failure", async () => {
    const result = await getLedgerOpenData(
      {},
      {},
      ledgerClient({
        rows: [],
        balances: [],
        balancesError: { message: "balances unavailable" },
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("balances unavailable");
  });

  it("surfaces a display-row failure", async () => {
    const result = await getLedgerOpenData(
      {},
      {},
      ledgerClient({
        rows: [],
        balances: [{ id: "p0", balance_remaining: 10 }],
        rowsError: { message: "rows unavailable" },
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("rows unavailable");
  });
});

describe("getPurchaseDetail", () => {
  it("starts the purchase and payment reads together", async () => {
    let paymentsStarted = false;

    const purchaseRow = makeDbPurchase("p1");
    const paymentRow = {
      id: "pay1",
      purchase_id: "p1",
      amount: 40,
      payment_date: "2026-08-10",
      note: null,
      created_at: "2026-08-10T00:00:00.000Z",
      updated_at: "2026-08-10T00:00:00.000Z",
    };

    const client = {
      from: (table: string) => {
        if (table === "purchases") {
          const q: Record<string, unknown> = {};
          const chain = () => q;
          q.select = chain;
          q.eq = chain;
          q.maybeSingle = () =>
            Promise.resolve({ data: purchaseRow, error: null });
          return q;
        }

        paymentsStarted = true;
        return rangeQuery([paymentRow]);
      },
    } as unknown as SupabaseClient;

    const pending = getPurchaseDetail("p1", client);
    expect(paymentsStarted).toBe(true);

    const result = await pending;
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data?.purchase.id).toBe("p1");
    expect(result.data?.payments).toHaveLength(1);
  });
});

describe("updatePurchase — server-client reads", () => {
  it("uses the injected client for the existing read, write and reload", async () => {
    let row = makeDbPurchase("p1", {
      amount_paid: 60,
      balance_remaining: 40,
      notes: null,
    });
    let reads = 0;
    let writes = 0;

    const q: Record<string, unknown> = {};
    const chain = () => q;
    q.select = chain;
    q.eq = chain;
    q.update = (patch: Record<string, unknown>) => {
      writes += 1;
      row = { ...row, ...patch };
      return q;
    };
    q.maybeSingle = () => {
      reads += 1;
      return Promise.resolve({ data: row, error: null });
    };

    const client = { from: () => q } as unknown as SupabaseClient;

    const result = await updatePurchase("p1", { notes: "updated" }, client);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.notes).toBe("updated");
    expect(reads).toBe(2);
    expect(writes).toBe(1);
  });
});

describe("settlePurchases — authoritative server result", () => {
  it("reports the actual cleared/skipped/total returned by the RPC", async () => {
    const calls: unknown[] = [];
    const client = {
      rpc: (name: string, args: unknown) => {
        calls.push({ name, args });
        return Promise.resolve({
          data: { cleared: 1, skipped: 1, total: "12.34" },
          error: null,
        });
      },
    } as unknown as SupabaseClient;

    const result = await settlePurchases(
      ["p1", "already-paid"],
      "2026-08-10",
      client,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toEqual({ cleared: 1, skipped: 1, total: 12.34 });
    expect(calls).toEqual([
      {
        name: "settle_purchases",
        args: {
          p_purchase_ids: ["p1", "already-paid"],
          p_payment_date: "2026-08-10",
        },
      },
    ]);
  });

  it("rejects an empty selection without calling the RPC", async () => {
    let called = false;
    const client = {
      rpc: () => {
        called = true;
        return Promise.resolve({ data: null, error: null });
      },
    } as unknown as SupabaseClient;

    const result = await settlePurchases([], "2026-08-10", client);

    expect(result.ok).toBe(false);
    expect(called).toBe(false);
  });

  it("surfaces an RPC failure", async () => {
    const client = {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { message: "settlement unavailable" },
        }),
    } as unknown as SupabaseClient;

    const result = await settlePurchases(["p1"], "2026-08-10", client);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("settlement unavailable");
  });
});

describe("search result completeness", () => {
  function rpcClient(
    pages: string[][],
    total: number,
  ): SupabaseClient {
    let call = 0;
    return {
      rpc: () =>
        Promise.resolve({
          data: { ids: pages[call++] ?? [], total },
          error: null,
        }),
    } as unknown as SupabaseClient;
  }

  it("rejects a purchase search that ends before the reported total", async () => {
    const result = await getPurchases(
      { search: "milk" },
      rpcClient([["p1"], []], 2),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("incomplete");
  });

  it("rejects a payment search that ends before the reported total", async () => {
    const result = await getPayments(
      { search: "milk" },
      rpcClient([["pay1"], []], 2),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("incomplete");
  });

  it("returns a complete purchase search", async () => {
    const client = {
      rpc: () =>
        Promise.resolve({
          data: { ids: ["p1", "p2"], total: 2 },
          error: null,
        }),
      from: () => {
        const q: Record<string, unknown> = {};
        const chain = () => q;
        q.select = chain;
        q.in = chain;
        q.order = chain;
        q.range = chain;
        q.then = (
          onFulfilled: (value: unknown) => unknown,
          onRejected?: (reason: unknown) => unknown,
        ) =>
          Promise.resolve({
            data: [
              makeDbPurchase("p1"),
              makeDbPurchase("p2"),
            ],
            error: null,
            count: 2,
          }).then(onFulfilled, onRejected);
        return q;
      },
    } as unknown as SupabaseClient;

    const result = await getPurchases({ search: "milk" }, client);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.map((purchase) => purchase.id)).toEqual(["p1", "p2"]);
  });
});

describe("fetchAllPages — PostgREST response caps", () => {
  const sizes = [0, 200, 201, 999, 1000, 1001, 2500];

  for (const size of sizes) {
    it(`returns every one of ${size} rows when the server caps at 100`, async () => {
      const rows = Array.from({ length: size }, (_, index) => ({
        id: `r${index}`,
      }));
      const serverCap = 100;

      const result = await fetchAllPages<{ id: string }>((from, to) => {
        const end = Math.min(to + 1, from + serverCap);
        return Promise.resolve({
          data: rows.slice(from, end),
          error: null,
          count: rows.length,
        });
      });

      expect(result.error).toBeNull();
      expect(result.count).toBe(size);
      expect(result.data).toHaveLength(size);
      expect(new Set(result.data.map((row) => row.id)).size).toBe(size);
      expect(result.data.map((row) => row.id)).toEqual(
        rows.map((row) => row.id),
      );
    });
  }

  it("handles a full-size 1000-row page without duplicates or gaps", async () => {
    const rows = Array.from({ length: 2500 }, (_, index) => ({
      id: `r${index}`,
    }));
    const calls: Array<[number, number]> = [];

    const result = await fetchAllPages<{ id: string }>((from, to) => {
      calls.push([from, to]);
      return Promise.resolve({
        data: rows.slice(from, to + 1),
        error: null,
        count: rows.length,
      });
    });

    expect(result.data.map((row) => row.id)).toEqual(
      rows.map((row) => row.id),
    );
    expect(calls.map(([from]) => from)).toEqual([0, 1000, 2000]);
  });

  it("returns the partial rows already read together with the error", async () => {
    const result = await fetchAllPages<{ id: string }>((from) =>
      from === 0
        ? Promise.resolve({
            data: [{ id: "r0" }],
            error: null,
            count: 2,
          })
        : Promise.resolve({
            data: null,
            error: { message: "network down" },
            count: 2,
          }),
    );

    expect(result.error?.message).toBe("network down");
    expect(result.data).toEqual([{ id: "r0" }]);
  });

  it("stops on an empty page even without a count", async () => {
    const result = await fetchAllPages<{ id: string }>(() =>
      Promise.resolve({ data: [], error: null }),
    );

    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
  });

  it("chunks ids without dropping or reordering them", () => {
    const ids = Array.from({ length: 250 }, (_, index) => `p${index}`);
    const chunks = chunkIds(ids, 100);

    expect(chunks.map((chunk) => chunk.length)).toEqual([100, 100, 50]);
    expect(chunks.flat()).toEqual(ids);
  });
});
