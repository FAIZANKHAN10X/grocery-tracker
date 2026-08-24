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
  getPurchaseById,
  getPurchaseDetail,
  createPurchase,
  updatePurchase,
  deletePurchase,
  createPurchaseItem,
  updatePurchaseItem,
  deletePurchaseItem,
} from "./purchases";

export {
  getPayments,
  createPayment,
  updatePayment,
  deletePayment,
} from "./payments";

export {
  getLedgerSummary,
  getDashboardData,
  getReportData,
  settlePurchases,
  type SettlePurchasesResult,
} from "./ledger";
