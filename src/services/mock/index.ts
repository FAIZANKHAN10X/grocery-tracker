/**
 * Mock data source package.
 * UI must never import from this folder — only via `src/services/index.ts`.
 */
export {
  getStores,
  getStoreById,
  getStoreDetail,
  createStore,
} from "./stores";

export {
  getPurchases,
  getPurchaseById,
  getPurchaseDetail,
  createPurchase,
  updatePurchase,
  deletePurchase,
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
} from "./ledger";
