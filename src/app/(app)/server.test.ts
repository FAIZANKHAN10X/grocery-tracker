import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockRequireAllowedUser, mockSupabase } = vi.hoisted(() => {
  const mockRequireAllowedUser = vi.fn();
  const mockSupabase = {} as unknown as never;
  return { mockRequireAllowedUser, mockSupabase };
});
const { mockGetDashboardData } = vi.hoisted(() => ({ mockGetDashboardData: vi.fn() }));
const { mockGetReportData } = vi.hoisted(() => ({ mockGetReportData: vi.fn() }));

vi.mock("@/lib/supabase/server-auth", () => ({
  requireAllowedUser: mockRequireAllowedUser,
}));

vi.mock("@/services/supabase/ledger", async (orig) => {
  const actual = (await orig()) as Record<string, unknown>;
  return {
    ...actual,
    getDashboardData: mockGetDashboardData,
    getReportData: mockGetReportData,
  };
});

import HomePage from "./(home)/page";
import ReportsRoute from "./reports/page";

const allowed = { supabase: mockSupabase, user: { id: "u1" } };

describe("Server Components — Tier A", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("HomePage fetches dashboard data when authenticated", async () => {
    mockRequireAllowedUser.mockResolvedValue(allowed);
    mockGetDashboardData.mockResolvedValue({ ok: true, data: { summary: { totalSpent: 100 }, openTotal: 50, openCount: 1, needsAttention: [], recentPurchases: [] } });

    const result = await HomePage();

    expect(mockGetDashboardData).toHaveBeenCalledWith({ range: "month" }, 5, mockSupabase);
    // Should return DashboardPage element with initialData
    expect(result).toBeDefined();
    expect((result as { props?: unknown })?.props).toBeDefined();
  });

  it("HomePage rejects unauthenticated before fetching data", async () => {
    mockRequireAllowedUser.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(HomePage()).rejects.toThrow("NEXT_REDIRECT");
    expect(mockGetDashboardData).not.toHaveBeenCalled();
  });

  it("ReportsRoute fetches report data when authenticated", async () => {
    mockRequireAllowedUser.mockResolvedValue(allowed);
    mockGetReportData.mockResolvedValue({ ok: true, data: { summary: { totalSpent: 200 }, topStores: [], openPurchases: [] } });

    const result = await ReportsRoute();

    expect(mockGetReportData).toHaveBeenCalledWith({ range: "month" }, mockSupabase);
    expect(result).toBeDefined();
  });

  it("ReportsRoute rejects unauthenticated before fetching data", async () => {
    mockRequireAllowedUser.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(ReportsRoute()).rejects.toThrow("NEXT_REDIRECT");
    expect(mockGetReportData).not.toHaveBeenCalled();
  });

  it("HomePage handles service error gracefully", async () => {
    mockRequireAllowedUser.mockResolvedValue(allowed);
    mockGetDashboardData.mockResolvedValue({ ok: false, error: "fail" });

    const result = await HomePage();
    // Should still render DashboardPage without initialData (fallback)
    expect(result).toBeDefined();
    expect(mockGetDashboardData).toHaveBeenCalled();
  });
});
