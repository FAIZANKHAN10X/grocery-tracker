import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debounce } from "./debounce";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("debounce", () => {
  it("runs once with the latest arguments", () => {
    const fn = vi.fn();
    const setSearch = debounce(fn, 275);

    setSearch("m");
    vi.advanceTimersByTime(100);
    setSearch("mi");
    vi.advanceTimersByTime(100);
    setSearch("milk");

    vi.advanceTimersByTime(274);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("milk");
  });

  it("does not fire after the last call is cancelled", () => {
    const fn = vi.fn();
    const setSearch = debounce(fn, 275);

    setSearch("milk");
    setSearch.cancel();
    vi.advanceTimersByTime(1_000);

    expect(fn).not.toHaveBeenCalled();
  });

  it("starts a new window for a later search", () => {
    const fn = vi.fn();
    const setSearch = debounce(fn, 275);

    setSearch("milk");
    vi.advanceTimersByTime(275);
    expect(fn).toHaveBeenCalledWith("milk");

    setSearch("rice");
    vi.advanceTimersByTime(275);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith("rice");
  });
});
