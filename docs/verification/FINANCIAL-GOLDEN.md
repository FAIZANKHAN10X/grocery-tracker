# Financial Golden Record — v3.0.0 baseline

Captured: 2026-12-02
Commit: `3a978ce` (v3.0.0)

**All values in this document are synthetic.** No real purchases, balances, payment histories, or account data are recorded here.

Purpose: lock the financial arithmetic contract so every modernization phase can prove totals, balances, payment histories, and ledger values are unchanged.

## 1. Deterministic fixture dataset

Defined in `src/services/financial-invariants.test.ts`.

| id | store | date | items | total | paid | balance | status |
|---|---|---|---|---|---:|---:|---|
| p1 | DMart | 2026-08-01 | Milk ×2 @30, Bread ×1 @20 | 80 | 30 | 50 | partial |
| p2 | DMart | 2026-08-05 | Rice ×1 @200 | 200 | 200 | 0 | paid |
| p3 | Local Mart | 2026-08-10 | Oil ×1 @150 | 150 | 0 | 150 | credit |
| p4 | Local Mart | 2026-08-15 | Sugar ×2 @40 | 80 | 40 | 40 | partial |
| p5 | DMart | 2026-08-20 | Eggs ×1 @60 | 60 | 60 | 0 | paid |

Overpayment edge case (p6, not part of the summary set):
- total 50, paid 60 → balance clamped to **0**, `amountPaid` preserved at **60**, status **paid**.

## 2. Hand-calculated aggregates

### Summary (all fixture purchases)

| Metric | Expected |
|---|---:|
| totalSpent | 570 |
| totalPaid | 330 |
| openBalances | 240 |
| purchaseCount | 5 |
| paidCount | 2 |
| partialCount | 2 |
| creditCount | 1 |

### Per store

| Store | Spent | Paid | Credit | Count |
|---|---:|---:|---:|---:|
| s1 (DMart) | 340 | 290 | 50 | 3 |
| s2 (Local Mart) | 230 | 40 | 190 | 2 |

### Reconciliation identities

- `sum(total) - sum(paid) = 570 - 330 = 240 = openBalances` ✓
- Per purchase: `amountPaid + balanceRemaining = totalAmount` for p1–p5 ✓
- Store sums: `340 + 230 = 570`; `290 + 40 = 330`; `50 + 190 = 240` ✓

## 3. Automated lock

`src/services/financial-invariants.test.ts` asserts the exact constants above against `roundMoney`, `deriveStatus`, `settlePurchase`, `sumItemPrices`, and `normalizePurchaseItem`. It does not recompute expected values with the code under test.

Run: `npx vitest run src/services/financial-invariants.test.ts`

Status: **PASS** (5 tests, verified on 2026-12-02).

## 4. Live UI record — UNVERIFIED

These values must be captured by the owner in a signed-in browser. They are **UNVERIFIED** until then. The agent cannot authenticate: the app is single-user gated with Google OAuth, and no test account or service-role key exists.

Do not write real values into a committed file. Capture them into a local, git-ignored note (`logs/` is git-ignored) and record only `match` / `mismatch` here.

| Surface | Range | Fields to capture | Result |
|---|---|---|---|
| Dashboard | This month | spent, paid, credit, purchase count | UNVERIFIED |
| Dashboard | All time | spent, paid, credit, purchase count | UNVERIFIED |
| Ledger | All, open only | open total, row count, one row balance | UNVERIFIED |
| Reports | This month | spent, paid, top store | UNVERIFIED |
| Purchases | This month | visible count, first row total + status | UNVERIFIED |
| Purchases | All | visible count, first row total + status | UNVERIFIED |
| Payments | This month | visible count, first payment amount | UNVERIFIED |
| Purchase detail | One purchase | total, paid, balance, sum of payment history | UNVERIFIED |

## 5. Re-verification points

| Phase | Reason | Result |
|---|---|---|
| 0 | Baseline | synthetic PASS; live UNVERIFIED |
| 3 | Dependency update (Supabase numeric/query behaviour) | synthetic PASS; live UNVERIFIED |
| 5 | Single initial fetch | synthetic PASS; live UNVERIFIED |
| 6 | SSR data plumbing and filter defaults | synthetic PASS; live UNVERIFIED |
| 9 | Final release gate | synthetic PASS; live UNVERIFIED |

**Rule:** any mismatch stops the phase. Never "fix" a discrepancy by changing a test or a displayed value.
