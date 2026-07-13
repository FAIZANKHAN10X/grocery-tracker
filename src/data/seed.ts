/**
 * Seed dataset for local mock services.
 * Components MUST NOT import this file — only the service layer may.
 *
 * Purchases are receipt-style sessions with multiple items.
 */
import type { Payment, Purchase, Store } from "@/types";
import { settlePurchase } from "@/utils/money";

export const seedStores: Store[] = [
  {
    id: "store_01",
    name: "City Mart",
    notes: "Corner grocery near home",
    createdAt: "2026-01-12T10:00:00.000Z",
    totalSpent: 0,
    totalPaid: 0,
    totalCredit: 0,
    purchaseCount: 0,
  },
  {
    id: "store_02",
    name: "Fresh Valley",
    notes: "Produce and dairy",
    createdAt: "2026-02-03T14:30:00.000Z",
    totalSpent: 0,
    totalPaid: 0,
    totalCredit: 0,
    purchaseCount: 0,
  },
  {
    id: "store_03",
    name: "Spice & Grain",
    createdAt: "2026-02-18T09:15:00.000Z",
    totalSpent: 0,
    totalPaid: 0,
    totalCredit: 0,
    purchaseCount: 0,
  },
  {
    id: "store_04",
    name: "Green Basket",
    createdAt: "2026-03-01T16:45:00.000Z",
    totalSpent: 0,
    totalPaid: 0,
    totalCredit: 0,
    purchaseCount: 0,
  },
];

const rawPurchases: Purchase[] = [
  {
    id: "pur_01",
    storeId: "store_01",
    date: "2026-07-10",
    items: [
      { id: "pi_01a", name: "Basmati rice 10kg", quantity: 1, unitPrice: 850, price: 850 },
      { id: "pi_01b", name: "Cooking oil 5L", quantity: 1, unitPrice: 720, price: 720 },
      { id: "pi_01c", name: "Salt 1kg", quantity: 1, unitPrice: 30, price: 30 },
    ],
    totalAmount: 0,
    status: "paid",
    amountPaid: 1600,
    balanceRemaining: 0,
    createdAt: "2026-07-10T12:00:00.000Z",
  },
  {
    id: "pur_02",
    storeId: "store_01",
    date: "2026-07-08",
    items: [
      { id: "pi_02a", name: "Atta 10kg", quantity: 1, unitPrice: 420, price: 420 },
      { id: "pi_02b", name: "Toor dal 2kg", quantity: 1, unitPrice: 280, price: 280 },
    ],
    totalAmount: 0,
    status: "partial",
    amountPaid: 300,
    balanceRemaining: 0,
    notes: "Pay rest next week",
    createdAt: "2026-07-08T15:30:00.000Z",
  },
  {
    id: "pur_03",
    storeId: "store_02",
    date: "2026-07-11",
    items: [
      { id: "pi_03a", name: "Whole milk (6L)", quantity: 1, unitPrice: 360, price: 360 },
      { id: "pi_03b", name: "Curd 1kg", quantity: 1, unitPrice: 90, price: 90 },
      { id: "pi_03c", name: "Paneer 500g", quantity: 1, unitPrice: 220, price: 220 },
    ],
    totalAmount: 0,
    status: "credit",
    amountPaid: 0,
    balanceRemaining: 0,
    createdAt: "2026-07-11T09:10:00.000Z",
  },
  {
    id: "pur_04",
    storeId: "store_02",
    date: "2026-07-05",
    items: [
      { id: "pi_04a", name: "Eggs (2 dozen)", quantity: 1, unitPrice: 180, price: 180 },
      { id: "pi_04b", name: "Bread", quantity: 1, unitPrice: 45, price: 45 },
    ],
    totalAmount: 0,
    status: "paid",
    amountPaid: 225,
    balanceRemaining: 0,
    createdAt: "2026-07-05T18:00:00.000Z",
  },
  {
    id: "pur_05",
    storeId: "store_03",
    date: "2026-07-09",
    items: [
      { id: "pi_05a", name: "Flour 25kg", quantity: 1, unitPrice: 980, price: 980 },
      { id: "pi_05b", name: "Sugar 5kg", quantity: 1, unitPrice: 240, price: 240 },
      { id: "pi_05c", name: "Tea 500g", quantity: 1, unitPrice: 180, price: 180 },
    ],
    totalAmount: 0,
    status: "partial",
    amountPaid: 700,
    balanceRemaining: 0,
    createdAt: "2026-07-09T11:45:00.000Z",
  },
  {
    id: "pur_06",
    storeId: "store_04",
    date: "2026-07-12",
    items: [
      { id: "pi_06a", name: "Tomatoes 2kg", quantity: 1, unitPrice: 80, price: 80 },
      { id: "pi_06b", name: "Onions 3kg", quantity: 1, unitPrice: 90, price: 90 },
      { id: "pi_06c", name: "Potatoes 5kg", quantity: 1, unitPrice: 120, price: 120 },
      { id: "pi_06d", name: "Coriander", quantity: 1, unitPrice: 20, price: 20 },
    ],
    totalAmount: 0,
    status: "credit",
    amountPaid: 0,
    balanceRemaining: 0,
    createdAt: "2026-07-12T08:20:00.000Z",
  },
  {
    id: "pur_07",
    storeId: "store_02",
    date: "2026-07-11",
    items: [
      { id: "pi_07a", name: "Chicken 1.5kg", quantity: 1, unitPrice: 450, price: 450 },
      { id: "pi_07b", name: "Masala pack", quantity: 1, unitPrice: 95, price: 95 },
    ],
    totalAmount: 0,
    status: "partial",
    amountPaid: 200,
    balanceRemaining: 0,
    notes: "Will clear Friday",
    createdAt: "2026-07-11T17:30:00.000Z",
  },
  {
    id: "pur_08",
    storeId: "store_01",
    date: "2026-07-07",
    items: [
      { id: "pi_08a", name: "Bread (weekly)", quantity: 1, unitPrice: 50, price: 50 },
      { id: "pi_08b", name: "Butter 500g", quantity: 1, unitPrice: 280, price: 280 },
      { id: "pi_08c", name: "Jam", quantity: 1, unitPrice: 120, price: 120 },
    ],
    totalAmount: 0,
    status: "paid",
    amountPaid: 450,
    balanceRemaining: 0,
    createdAt: "2026-07-07T07:45:00.000Z",
  },
  {
    id: "pur_09",
    storeId: "store_03",
    date: "2026-06-20",
    items: [
      { id: "pi_09a", name: "Lentils 2kg", quantity: 1, unitPrice: 260, price: 260 },
      { id: "pi_09b", name: "Chana 1kg", quantity: 1, unitPrice: 110, price: 110 },
    ],
    totalAmount: 0,
    status: "credit",
    amountPaid: 0,
    balanceRemaining: 0,
    createdAt: "2026-06-20T16:00:00.000Z",
  },
  {
    id: "pur_10",
    date: "2026-07-12",
    items: [
      { id: "pi_10a", name: "Snacks (market stall)", quantity: 1, unitPrice: 80, price: 80 },
      { id: "pi_10b", name: "Coconut water", quantity: 1, unitPrice: 40, price: 40 },
    ],
    totalAmount: 0,
    status: "paid",
    amountPaid: 120,
    balanceRemaining: 0,
    notes: "No store recorded",
    createdAt: "2026-07-12T19:00:00.000Z",
  },
];

/** Settled seed purchases (totals / balances derived from items). */
export const seedPurchases: Purchase[] = rawPurchases.map((p) =>
  settlePurchase(p),
);

export const seedPayments: Payment[] = [
  {
    id: "pay_01",
    purchaseId: "pur_01",
    amount: 1600,
    date: "2026-07-10",
    note: "Initial payment",
    createdAt: "2026-07-10T12:05:00.000Z",
  },
  {
    id: "pay_02",
    purchaseId: "pur_02",
    amount: 300,
    date: "2026-07-08",
    note: "Initial payment",
    createdAt: "2026-07-08T15:35:00.000Z",
  },
  {
    id: "pay_03",
    purchaseId: "pur_04",
    amount: 225,
    date: "2026-07-05",
    note: "Initial payment",
    createdAt: "2026-07-05T18:05:00.000Z",
  },
  {
    id: "pay_04",
    purchaseId: "pur_05",
    amount: 700,
    date: "2026-07-09",
    note: "Initial payment",
    createdAt: "2026-07-09T11:50:00.000Z",
  },
  {
    id: "pay_05",
    purchaseId: "pur_07",
    amount: 200,
    date: "2026-07-11",
    note: "Initial payment",
    createdAt: "2026-07-11T17:40:00.000Z",
  },
  {
    id: "pay_06",
    purchaseId: "pur_08",
    amount: 450,
    date: "2026-07-07",
    note: "Initial payment",
    createdAt: "2026-07-07T07:50:00.000Z",
  },
  {
    id: "pay_07",
    purchaseId: "pur_10",
    amount: 120,
    date: "2026-07-12",
    note: "Initial payment",
    createdAt: "2026-07-12T19:05:00.000Z",
  },
];
