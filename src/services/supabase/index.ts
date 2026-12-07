/**
 * Supabase-backed data source.
 * UI must import only via `@/services` (see services/index.ts).
 */
export {
  getStores,
  getStoreById,
  getStoreDetail,
  createStore,
  updateStore,
  deleteStore,
} from "./stores";

export {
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
  PURCHASE_PAGE_SIZE,
  type PaginatedPurchases,
  type LedgerOpenData,
} from "./purchases";

export {
  LEDGER_PAGE_SIZE,
  summarizeLedgerSelection,
  type LedgerSelectionSummary,
} from "./ledger-aggregates";

export {
  getPayments,
  getPaymentsPage,
  createPayment,
  updatePayment,
  deletePayment,
  PAYMENT_PAGE_SIZE,
  type PaginatedPayments,
} from "./payments";

export {
  getLedgerSummary,
  getDashboardData,
  getReportData,
  settlePurchases,
  type SettlePurchasesResult,
} from "./ledger";
