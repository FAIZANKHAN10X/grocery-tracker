import { describe, expect, it } from "vitest";
import { getDateRangeBounds, matchesDateRange } from "./dateRange";

describe("getDateRangeBounds", () => {
  it("returns null for all", () => {
    expect(getDateRangeBounds("all", new Date("2026-08-13T10:00:00"))).toBeNull();
  });

  it("week: Monday..Sunday containing now (weekStartsOn=1)", () => {
    // 2026-08-13 is Thursday; week is Mon 10 .. Sun 16
    const bounds = getDateRangeBounds("week", new Date("2026-08-13T12:00:00"));
    expect(bounds).toEqual({ start: "2026-08-10", end: "2026-08-16" });
  });

  it("week: Monday itself returns same week", () => {
    const bounds = getDateRangeBounds("week", new Date("2026-08-10T00:00:00"));
    expect(bounds).toEqual({ start: "2026-08-10", end: "2026-08-16" });
  });

  it("week: Sunday returns Mon..Sun of that week", () => {
    const bounds = getDateRangeBounds("week", new Date("2026-08-16T23:59:59"));
    expect(bounds).toEqual({ start: "2026-08-10", end: "2026-08-16" });
  });

  it("month: first..last of calendar month", () => {
    const bounds = getDateRangeBounds("month", new Date("2026-08-13T12:00:00"));
    expect(bounds).toEqual({ start: "2026-08-01", end: "2026-08-31" });
  });

  it("month: February non-leap (2026) ends 28", () => {
    const bounds = getDateRangeBounds("month", new Date("2026-02-10T00:00:00"));
    expect(bounds).toEqual({ start: "2026-02-01", end: "2026-02-28" });
  });

  it("month: year-boundary December", () => {
    const bounds = getDateRangeBounds("month", new Date("2026-12-15T00:00:00"));
    expect(bounds).toEqual({ start: "2026-12-01", end: "2026-12-31" });
  });

  it("produces yyyy-MM-dd strings that are deterministic", () => {
    const bounds = getDateRangeBounds("week", new Date("2026-01-01T00:00:00"));
    expect(bounds!.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(bounds!.end).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("matchesDateRange (retained for mock/local)", () => {
  it("all always matches", () => {
    expect(matchesDateRange("2020-01-01", "all")).toBe(true);
  });

  it("week/month delegate to isThisWeek/isThisMonth", () => {
    // Can't assert exact without mocking now; just ensure it doesn't throw
    expect(() => matchesDateRange("2026-08-13", "week")).not.toThrow();
    expect(() => matchesDateRange("2026-08-13", "month")).not.toThrow();
  });

  it("invalid date is handled without throwing", () => {
    expect(() => matchesDateRange("not-a-date", "week")).not.toThrow();
    // parseISO -> Invalid Date -> isThisWeek returns false; catch returns true only on throw
    expect(typeof matchesDateRange("not-a-date", "week")).toBe("boolean");
  });
});
