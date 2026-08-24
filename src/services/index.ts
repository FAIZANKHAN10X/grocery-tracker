/**
 * Public service API — the only data entry point for UI code.
 *
 * Backend: Supabase (Phase 6).
 * Mock package remains under `./mock` for local/offline fallback during development:
 * temporarily re-export from `./mock` instead of `./supabase` if needed.
 */
export type { ServiceResult } from "./result";
export { ok, err } from "./result";

export {
  getStores,
  getStoreById,
  getStoreDetail,
  createStore,
  updateStore,
  deleteStore,
  getPurchases,
  getPurchaseById,
  getPurchaseDetail,
  createPurchase,
  updatePurchase,
  deletePurchase,
  createPurchaseItem,
  updatePurchaseItem,
  deletePurchaseItem,
  getPayments,
  createPayment,
  updatePayment,
  deletePayment,
  getLedgerSummary,
  getDashboardData,
  getReportData,
  settlePurchases,
} from "./supabase";

export type { SettlePurchasesResult } from "./supabase";

export {
  hasUnownedData,
  claimUnownedData,
  type ClaimUnownedResult,
} from "./auth-data";

