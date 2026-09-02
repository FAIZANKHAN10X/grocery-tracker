import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockGetUser, mockSupabase } = vi.hoisted(() => {
  const mockGetUser = vi.fn();
  const mockSupabase = { auth: { getUser: mockGetUser } } as unknown as never;
  return { mockGetUser, mockSupabase };
});
const { mockGetDashboardData } = vi.hoisted(() => ({ mockGetDashboardData: vi.fn() }));
const { mockGetReportData } = vi.hoisted(() => ({ mockGetReportData: vi.fn() }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() => Promise.resolve(mockSupabase)),
}));

vi.mock("@/services/supabase/ledger", async (orig) => {
  const actual = (await orig()) as Record<string, unknown>;
  return {
    ...actual,
    getDashboardData: mockGetDashboardData,
    getReportData: mockGetReportData,
  };
});

import HomePage from "./page";
import ReportsRoute from "./reports/page";

describe("Server Components — Tier A", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("HomePage fetches dashboard data when authenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    mockGetDashboardData.mockResolvedValue({ ok: true, data: { summary: { totalSpent: 100 }, openTotal: 50, openCount: 1, needsAttention: [], recentPurchases: [] } });

    const result = await HomePage();

    expect(mockGetDashboardData).toHaveBeenCalledWith({ range: "month" }, 5, mockSupabase);
    // Should return DashboardPage element with initialData
    expect(result).toBeDefined();
    expect((result as { props?: unknown })?.props).toBeDefined();
  });

  it("HomePage falls back to client when unauthenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const result = await HomePage();
    expect(mockGetDashboardData).not.toHaveBeenCalled();
    expect(result).toBeDefined();
  });

  it("ReportsRoute fetches report data when authenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    mockGetReportData.mockResolvedValue({ ok: true, data: { summary: { totalSpent: 200 }, topStores: [], openPurchases: [] } });

    const result = await ReportsRoute();

    expect(mockGetReportData).toHaveBeenCalledWith({ range: "month" }, mockSupabase);
    expect(result).toBeDefined();
  });

  it("ReportsRoute falls back when unauthenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const result = await ReportsRoute();
    expect(mockGetReportData).not.toHaveBeenCalled();
    expect(result).toBeDefined();
  });

  it("HomePage handles service error gracefully", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    mockGetDashboardData.mockResolvedValue({ ok: false, error: "fail" });

    const result = await HomePage();
    // Should still render DashboardPage without initialData (fallback)
    expect(result).toBeDefined();
    expect(mockGetDashboardData).toHaveBeenCalled();
  });
});
