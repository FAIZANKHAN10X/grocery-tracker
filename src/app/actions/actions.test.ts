import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockRevalidate } = vi.hoisted(() => ({ mockRevalidate: vi.fn() }));
const { mockRequireAllowedUserForAction, mockSupabase } = vi.hoisted(() => {
  const mockRequireAllowedUserForAction = vi.fn();
  const mockSupabase = {} as unknown as never;
  return { mockRequireAllowedUserForAction, mockSupabase };
});
const { mockCreatePurchase } = vi.hoisted(() => ({ mockCreatePurchase: vi.fn() }));
const { mockCreatePayment } = vi.hoisted(() => ({ mockCreatePayment: vi.fn() }));
const { mockSettle } = vi.hoisted(() => ({ mockSettle: vi.fn() }));
const { mockUpdatePurchase } = vi.hoisted(() => ({ mockUpdatePurchase: vi.fn() }));
const { mockDeletePurchase } = vi.hoisted(() => ({ mockDeletePurchase: vi.fn() }));
const { mockDeletePayment } = vi.hoisted(() => ({ mockDeletePayment: vi.fn() }));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidate(...args),
}));

vi.mock("@/lib/supabase/server-auth", () => ({
  requireAllowedUserForAction: mockRequireAllowedUserForAction,
}));

vi.mock("@/services/supabase/purchases", async (orig) => {
  const actual = (await orig()) as Record<string, unknown>;
  return { ...actual, createPurchase: mockCreatePurchase, updatePurchase: mockUpdatePurchase, deletePurchase: mockDeletePurchase };
});
vi.mock("@/services/supabase/payments", async (orig) => {
  const actual = (await orig()) as Record<string, unknown>;
  return { ...actual, createPayment: mockCreatePayment, deletePayment: mockDeletePayment };
});
vi.mock("@/services/supabase/ledger", async (orig) => {
  const actual = (await orig()) as Record<string, unknown>;
  return { ...actual, settlePurchases: mockSettle };
});

import { createPurchaseAction, deletePurchaseAction, updatePurchaseAction } from "./purchases";
import { createPaymentAction, deletePaymentAction } from "./payments";
import { settlePurchasesAction } from "./ledger";

const allowed = { ok: true as const, supabase: mockSupabase, user: { id: "u1" } };

describe("Server Actions — Tier 1", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAllowedUserForAction.mockReset();
    mockCreatePurchase.mockReset();
    mockCreatePayment.mockReset();
    mockSettle.mockReset();
    mockUpdatePurchase.mockReset();
    mockDeletePurchase.mockReset();
    mockDeletePayment.mockReset();
  });

  describe("auth guard", () => {
    it("createPurchase rejects unauthenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "Not authenticated. Please sign in again." });
      const result = await createPurchaseAction({
        date: "2026-08-10",
        items: [{ name: "Milk", price: 10, quantity: 1, unitPrice: 10 }],
        paymentMode: "paid",
      } as never);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/Not authenticated/);
      expect(mockCreatePurchase).not.toHaveBeenCalled();
    });

    it("createPurchase rejects a non-allowlisted account", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "This account is not authorised to use this app." });
      const result = await createPurchaseAction({
        date: "2026-08-10",
        items: [{ name: "Milk", price: 10, quantity: 1, unitPrice: 10 }],
        paymentMode: "paid",
      } as never);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/not authorised/);
      expect(mockCreatePurchase).not.toHaveBeenCalled();
    });

    it("createPayment rejects unauthenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "Not authenticated. Please sign in again." });
      const result = await createPaymentAction({ purchaseId: "p1", amount: 10, date: "2026-08-10" });
      expect(result.ok).toBe(false);
      expect(mockCreatePayment).not.toHaveBeenCalled();
    });

    it("settle rejects unauthenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "Not authenticated. Please sign in again." });
      const result = await settlePurchasesAction(["p1"], "2026-08-10");
      expect(result.ok).toBe(false);
      expect(mockSettle).not.toHaveBeenCalled();
    });

    it("settle rejects empty ids even when authenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue(allowed);
      const result = await settlePurchasesAction([], "2026-08-10");
      expect(result.ok).toBe(false);
      expect((result as { ok: false; error: string }).error).toMatch(/Select at least one/);
    });
  });

  describe("authenticated success path", () => {
    beforeEach(() => {
      mockRequireAllowedUserForAction.mockResolvedValue(allowed);
    });

    it("createPurchase delegates to service with server client and revalidates", async () => {
      mockCreatePurchase.mockResolvedValue({ ok: true, data: { id: "new-id" } });
      const result = await createPurchaseAction({
        date: "2026-08-10",
        items: [{ name: "Milk", price: 10, quantity: 1, unitPrice: 10 }],
        paymentMode: "paid",
      } as never);
      expect(result.ok).toBe(true);
      expect(mockCreatePurchase).toHaveBeenCalledWith(
        expect.objectContaining({ date: "2026-08-10" }),
        mockSupabase,
      );
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases");
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases/new-id");
    });

    it("createPayment delegates and revalidates", async () => {
      mockCreatePayment.mockResolvedValue({ ok: true, data: { id: "pay1" } });
      const result = await createPaymentAction({ purchaseId: "p1", amount: 10, date: "2026-08-10" });
      expect(result.ok).toBe(true);
      expect(mockCreatePayment).toHaveBeenCalledWith(
        expect.objectContaining({ purchaseId: "p1" }),
        mockSupabase,
      );
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases/p1");
      expect(mockRevalidate).toHaveBeenCalledWith("/payments");
    });

    it("settle delegates and revalidates ledger", async () => {
      mockSettle.mockResolvedValue({ ok: true, data: { cleared: 1, skipped: 0, total: 50 } });
      const result = await settlePurchasesAction(["p1", "p2"], "2026-08-10");
      expect(result.ok).toBe(true);
      expect(mockSettle).toHaveBeenCalledWith(["p1", "p2"], "2026-08-10", mockSupabase);
      expect(mockRevalidate).toHaveBeenCalledWith("/ledger");
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases/p1");
    });

    it("error propagation without leaking internals", async () => {
      mockCreatePayment.mockResolvedValue({ ok: false, error: "Payment exceeds remaining balance." });
      const result = await createPaymentAction({ purchaseId: "p1", amount: 999, date: "2026-08-10" });
      expect(result.ok).toBe(false);
      expect((result as { ok: false; error: string }).error).toBe("Payment exceeds remaining balance.");
      // Should not revalidate on failure
      expect(mockRevalidate).not.toHaveBeenCalled();
    });
  });
});

describe("Server Actions — Tier 2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAllowedUserForAction.mockReset();
    mockUpdatePurchase.mockReset();
    mockDeletePurchase.mockReset();
    mockDeletePayment.mockReset();
  });

  describe("auth guard", () => {
    it("updatePurchase rejects unauthenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "Not authenticated. Please sign in again." });
      const result = await updatePurchaseAction("p1", { notes: "hi" });
      expect(result.ok).toBe(false);
      expect(mockUpdatePurchase).not.toHaveBeenCalled();
    });

    it("deletePurchase rejects unauthenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "Not authenticated. Please sign in again." });
      const result = await deletePurchaseAction("p1");
      expect(result.ok).toBe(false);
      expect(mockDeletePurchase).not.toHaveBeenCalled();
    });

    it("deletePayment rejects unauthenticated", async () => {
      mockRequireAllowedUserForAction.mockResolvedValue({ ok: false, error: "Not authenticated. Please sign in again." });
      const result = await deletePaymentAction("pay1");
      expect(result.ok).toBe(false);
      expect(mockDeletePayment).not.toHaveBeenCalled();
    });
  });

  describe("authenticated delegation", () => {
    beforeEach(() => {
      mockRequireAllowedUserForAction.mockResolvedValue(allowed);
    });

    it("updatePurchase delegates with server client and revalidates", async () => {
      mockUpdatePurchase.mockResolvedValue({ ok: true, data: { id: "p1" } });
      const result = await updatePurchaseAction("p1", { notes: "new" });
      expect(result.ok).toBe(true);
      expect(mockUpdatePurchase).toHaveBeenCalledWith("p1", { notes: "new" }, mockSupabase);
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases/p1");
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases");
      // A purchase's store/date shows on the payments list too.
      expect(mockRevalidate).toHaveBeenCalledWith("/payments");
    });

    it("deletePurchase delegates and revalidates", async () => {
      mockDeletePurchase.mockResolvedValue({ ok: true, data: { id: "p1" } });
      const result = await deletePurchaseAction("p1");
      expect(result.ok).toBe(true);
      expect(mockDeletePurchase).toHaveBeenCalledWith("p1", mockSupabase);
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases");
      expect(mockRevalidate).toHaveBeenCalledWith("/");
    });

    it("deletePayment delegates and revalidates", async () => {
      mockDeletePayment.mockResolvedValue({ ok: true, data: { id: "pay1" } });
      const result = await deletePaymentAction("pay1");
      expect(result.ok).toBe(true);
      expect(mockDeletePayment).toHaveBeenCalledWith("pay1", mockSupabase);
      expect(mockRevalidate).toHaveBeenCalledWith("/payments");
      expect(mockRevalidate).toHaveBeenCalledWith("/ledger");
    });

    it("deletePayment revalidates the known purchase detail route", async () => {
      mockDeletePayment.mockResolvedValue({ ok: true, data: { id: "pay1" } });
      await deletePaymentAction("pay1", "p1");
      expect(mockRevalidate).toHaveBeenCalledWith("/purchases/p1");
    });

    it("failed delete does not revalidate", async () => {
      mockDeletePurchase.mockResolvedValue({ ok: false, error: "Purchase not found." });
      const result = await deletePurchaseAction("missing");
      expect(result.ok).toBe(false);
      expect(mockRevalidate).not.toHaveBeenCalled();
    });
  });
});
