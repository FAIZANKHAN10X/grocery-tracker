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
  getPurchasesPage,
  getLedgerOpenData,
  getPurchaseById,
  getPurchaseDetail,
  createPurchase,
  updatePurchase,
  deletePurchase,
  createPurchaseItem,
  updatePurchaseItem,
  deletePurchaseItem,
  getPayments,
  getPaymentsPage,
  createPayment,
  updatePayment,
  deletePayment,
  getLedgerSummary,
  getDashboardData,
  getReportData,
  settlePurchases,
  PURCHASE_PAGE_SIZE,
  PAYMENT_PAGE_SIZE,
  LEDGER_PAGE_SIZE,
  summarizeLedgerSelection,
} from "./supabase";

export type {
  SettlePurchasesResult,
  PaginatedPurchases,
  PaginatedPayments,
  LedgerOpenData,
  LedgerSelectionSummary,
} from "./supabase";

export {
  hasUnownedData,
  claimUnownedData,
  type ClaimUnownedResult,
} from "./auth-data";

