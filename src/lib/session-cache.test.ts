import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CACHE_STALE_MS,
  cacheEntryCount,
  cacheEpoch,
  cacheKey,
  clearSessionCache,
  dedupeRequest,
  invalidateCache,
  invalidateFinancialCaches,
  readCacheEntry,
  readViewState,
  subscribeCache,
  viewStateCount,
  writeCache,
  writeViewState,
} from "./session-cache";

beforeEach(() => {
  clearSessionCache();
});

describe("cache keys", () => {
  it("is stable for the same filters and separates different ones", () => {
    expect(cacheKey("purchases", "month", "all", "milk", 2)).toBe(
      cacheKey("purchases", "month", "all", "milk", 2),
    );
    expect(cacheKey("purchases", "month", "all", "milk", 2)).not.toBe(
      cacheKey("purchases", "month", "credit", "milk", 2),
    );
    expect(cacheKey("purchases", "month", "all", "milk", 1)).not.toBe(
      cacheKey("purchases", "month", "all", "milk", 2),
    );
  });

  it("encodes separators so a value cannot collide with another group", () => {
    expect(cacheKey("purchase", "a:b")).not.toBe(cacheKey("purchase", "a", "b"));
  });

  it("treats a missing filter the same as an explicit dash", () => {
    expect(cacheKey("stores", undefined)).toBe(cacheKey("stores", null));
  });

  it("keeps an unfiltered group inside its group prefix", () => {
    writeCache(cacheKey("stores"), 1);
    writeCache(cacheKey("stores", "aldi"), 2);

    expect(invalidateCache("stores:")).toEqual([
      cacheKey("stores"),
      cacheKey("stores", "aldi"),
    ]);
  });
});

describe("repeat navigation", () => {
  it("returns a fresh value without needing another load", () => {
    writeCache("dashboard:month", { openTotal: 10 }, 1_000);

    const first = readCacheEntry<{ openTotal: number }>(
      "dashboard:month",
      CACHE_STALE_MS.dashboard,
      2_000,
    );
    const repeat = readCacheEntry<{ openTotal: number }>(
      "dashboard:month",
      CACHE_STALE_MS.dashboard,
      20_000,
    );

    expect(first).toEqual({
      state: "fresh",
      data: { openTotal: 10 },
      ageMs: 1_000,
    });
    expect(repeat).toMatchObject({ state: "fresh", data: { openTotal: 10 } });
  });

  it("marks a value stale after the window so it can refresh in the background", () => {
    writeCache("ledger:all:0", { totalOwing: 50 }, 1_000);

    expect(
      readCacheEntry("ledger:all:0", CACHE_STALE_MS.ledger, 15_999),
    ).toMatchObject({ state: "fresh" });
    expect(
      readCacheEntry("ledger:all:0", CACHE_STALE_MS.ledger, 16_000),
    ).toMatchObject({ state: "stale", data: { totalOwing: 50 } });
  });

  it("returns a miss for an unseen key", () => {
    expect(readCacheEntry("payments:month:-:0", 30_000)).toEqual({
      state: "miss",
    });
  });
});

describe("invalidation", () => {
  it("drops one group and leaves other groups alone", () => {
    writeCache("ledger:all:0", 1);
    writeCache("ledger:month:0", 2);
    writeCache("purchases:month:all:-:0", 3);

    const seen: Array<readonly string[] | null> = [];
    const unsubscribe = subscribeCache((keys) => seen.push(keys));
    const removed = invalidateCache("ledger:");
    unsubscribe();

    expect(removed.sort()).toEqual(["ledger:all:0", "ledger:month:0"]);
    expect(readCacheEntry("ledger:all:0", 30_000).state).toBe("miss");
    expect(readCacheEntry("purchases:month:all:-:0", 30_000).state).toBe(
      "fresh",
    );
    expect(seen).toEqual([["ledger:all:0", "ledger:month:0"]]);
  });

  it("clears every financial group after a mutation", () => {
    writeCache("dashboard:month", 1);
    writeCache("reports:month", 1);
    writeCache("purchases:month:all:-:0", 1);
    writeCache("purchase:p1", 1);
    writeCache("payments:month:-:0", 1);
    writeCache("ledger:all:0", 1);
    writeCache("stores:-", 1);
    writeCache("prefs:theme", 1);

    invalidateFinancialCaches();

    expect(cacheEntryCount()).toBe(1);
    expect(readCacheEntry("prefs:theme", 30_000).state).toBe("fresh");
  });

  it("does not match a group that only shares a prefix text", () => {
    writeCache("ledger:all:0", 1);
    writeCache("ledgerx:value", 2);

    invalidateCache("ledger:");

    expect(readCacheEntry("ledger:all:0", 30_000).state).toBe("miss");
    expect(readCacheEntry("ledgerx:value", 30_000).state).toBe("fresh");
  });
});

describe("in-flight deduplication", () => {
  it("shares one request between identical loads, then retries later", async () => {
    const loader = vi.fn(async () => ({ value: 1 }));

    const [first, second] = await Promise.all([
      dedupeRequest("dashboard:month", loader),
      dedupeRequest("dashboard:month", loader),
    ]);

    expect(loader).toHaveBeenCalledTimes(1);
    expect(first).toBe(second);

    await dedupeRequest("dashboard:month", loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("supersedes an in-flight read when the cache is invalidated", async () => {
    let finishOld = (_value: string) => {};
    const oldLoader = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          finishOld = resolve;
        }),
    );
    const seen: Array<readonly string[] | null> = [];
    const unsubscribe = subscribeCache((keys) => seen.push(keys));
    const oldRequest = dedupeRequest("ledger:all:0", oldLoader);
    const before = cacheEpoch();

    invalidateFinancialCaches();
    expect(cacheEpoch()).toBeGreaterThan(before);
    // A first load that had not cached anything is still superseded, so its
    // screen revalidates instead of keeping pre-mutation data.
    expect(seen).toEqual([["ledger:all:0"]]);

    // A caller after the mutation must not join the pre-mutation promise.
    const newLoader = vi.fn(async () => "fresh");
    await expect(dedupeRequest("ledger:all:0", newLoader)).resolves.toBe(
      "fresh",
    );
    expect(newLoader).toHaveBeenCalledTimes(1);

    finishOld("stale");
    await expect(oldRequest).resolves.toBe("stale");
    unsubscribe();
  });

  it("removes a failed request so the next attempt runs again", async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("ok");

    await expect(dedupeRequest("ledger:all:0", loader)).rejects.toThrow(
      "offline",
    );
    await expect(dedupeRequest("ledger:all:0", loader)).resolves.toBe("ok");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("does not overwrite cached data when a refresh fails", async () => {
    writeCache("ledger:all:0", { totalOwing: 50 }, 1_000);

    await expect(
      dedupeRequest("ledger:all:0", async () => {
        throw new Error("network down");
      }),
    ).rejects.toThrow("network down");

    expect(
      readCacheEntry<{ totalOwing: number }>(
        "ledger:all:0",
        CACHE_STALE_MS.ledger,
        1_000,
      ),
    ).toMatchObject({ state: "fresh", data: { totalOwing: 50 } });
  });
});

describe("session cleanup", () => {
  it("clears data and view state and notifies every listener", () => {
    writeCache("ledger:all:0", 1);
    writeViewState("view:ledger:page", 3);
    const seen: Array<readonly string[] | null> = [];
    const unsubscribe = subscribeCache((keys) => seen.push(keys));

    clearSessionCache();
    unsubscribe();

    expect(cacheEntryCount()).toBe(0);
    expect(viewStateCount()).toBe(0);
    expect(readViewState("view:ledger:page", 0)).toBe(0);
    expect(seen).toEqual([null]);
  });

  it("keeps view state until the session ends", () => {
    expect(readViewState("view:purchases:range", "month")).toBe("month");

    writeViewState("view:purchases:range", "week");
    writeViewState("view:purchases:page", 2);

    expect(readViewState("view:purchases:range", "month")).toBe("week");
    expect(readViewState("view:purchases:page", 0)).toBe(2);
  });
});
