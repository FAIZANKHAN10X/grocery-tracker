/** Settlement status for a purchase session (derived from amounts). */
export type PaymentStatus = "paid" | "partial" | "credit";

/** User-selected payment intent when creating a purchase */
export type PaymentMode = "paid" | "partial" | "credit";

/** Includes "all" for list filters */
export type StatusFilter = PaymentStatus | "all";

/** Time-range filters used across ledger & reports */
export type DateRangePreset = "all" | "week" | "month";

/**
 * Place where the user bought groceries.
 * Context only — not a CRM customer.
 */
export interface Store {
  id: string;
  name: string;
  notes?: string;
  /** ISO datetime */
  createdAt: string;
  /** Denormalized: sum of purchase totals at this store */
  totalSpent: number;
  /** Denormalized: sum of amountPaid on purchases at this store */
  totalPaid: number;
  /** Denormalized: sum of balances still owed at this store */
  totalCredit: number;
  purchaseCount: number;
}

/**
 * One line on a grocery receipt / purchase session.
 * Line total `price` should equal quantity × unitPrice (enforced in services).
 */
export interface PurchaseItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  /** Line total in INR */
  price: number;
}

/**
 * A purchase session (receipt): one shopping trip with many items.
 */
export interface Purchase {
  id: string;
  /** Optional — where the trip happened */
  storeId?: string;
  /** ISO calendar date (YYYY-MM-DD) */
  date: string;
  items: PurchaseItem[];
  /** Sum of item prices */
  totalAmount: number;
  status: PaymentStatus;
  amountPaid: number;
  balanceRemaining: number;
  notes?: string;
  /** ISO datetime */
  createdAt: string;
}

export interface Payment {
  id: string;
  purchaseId: string;
  amount: number;
  /** ISO calendar date (YYYY-MM-DD) */
  date: string;
  note?: string;
  /** ISO datetime */
  createdAt: string;
}

/** Personal spend / credit KPIs */
export interface LedgerSummary {
  totalSpent: number;
  totalPaid: number;
  totalCredit: number;
  openBalances: number;
  purchaseCount: number;
  storeCount: number;
  paidCount: number;
  partialCount: number;
  creditCount: number;
}

/** Purchase list row with resolved store label */
export interface PurchaseWithStore extends Purchase {
  storeName?: string;
}

/** Payment list row with purchase context */
export interface PaymentWithDetails extends Payment {
  /** Human label for the parent purchase (receipt summary) */
  purchaseLabel: string;
  storeName?: string;
}

/** Store detail payload */
export interface StoreDetail {
  store: Store;
  purchases: Purchase[];
  payments: PaymentWithDetails[];
  summary: {
    totalSpent: number;
    totalPaid: number;
    balanceDue: number;
  };
}

/** Dashboard batch payload */
export interface DashboardData {
  /** Period-filtered spend/paid metrics */
  summary: LedgerSummary;
  /** Live open credit (all time — not range-filtered) */
  openTotal: number;
  openCount: number;
  /** Open purchases needing attention (highest remaining first) */
  needsAttention: PurchaseWithStore[];
  recentPurchases: PurchaseWithStore[];
}

/** Reports batch payload */
export interface ReportData {
  summary: LedgerSummary;
  topStores: StoreSpendRow[];
  openPurchases: PurchaseWithStore[];
}

export interface StoreSpendRow {
  storeId: string;
  storeName: string;
  totalSpent: number;
  totalCredit: number;
  purchaseCount: number;
}

/** Full purchase session for detail screen */
export interface PurchaseDetail {
  purchase: PurchaseWithStore;
  /** Chronological (oldest first) */
  payments: Payment[];
}

/** Filters shared by list endpoints */
export interface ListFilters {
  range?: DateRangePreset;
  status?: StatusFilter;
  storeId?: string;
  search?: string;
  /** When true, only purchases with balanceRemaining > 0 */
  openOnly?: boolean;
}

/** Line input when creating a purchase (ids assigned by service) */
export interface CreatePurchaseItemInput {
  name: string;
  price: number;
  quantity?: number;
  unitPrice?: number;
}

export interface CreatePurchaseInput {
  date: string;
  storeId?: string;
  /** Create a new store by name when storeId is omitted */
  newStoreName?: string;
  items: CreatePurchaseItemInput[];
  /**
   * Payment intent at save time.
   * - paid → amountPaid = total
   * - credit → amountPaid = 0
   * - partial → amountPaid from field
   */
  paymentMode: PaymentMode;
  /** Required when paymentMode is partial */
  amountPaid?: number;
  notes?: string;
}

export interface CreatePaymentInput {
  purchaseId: string;
  amount: number;
  date: string;
  note?: string;
}

/** Meta edit for an existing purchase session (items edited via recreate later if needed) */
export interface UpdatePurchaseInput {
  date?: string;
  storeId?: string | null;
  notes?: string | null;
  items?: CreatePurchaseItemInput[];
}

export interface UpdatePaymentInput {
  amount?: number;
  date?: string;
  note?: string | null;
}

export interface CreateStoreInput {
  name: string;
  notes?: string;
}
