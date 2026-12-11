# Product specification — Personal Grocery Credit Tracker

**Status:** Design (not implementation)  
**Audience:** One person tracking their own grocery spending, partial payments, and store credit  
**Date:** 2026-07-13  

This document is the product source of truth for UX and scope. Engineering follows `AGENTS.md` and this spec.

---

## 1. Product vision

### One-liner

**Know what you spent on groceries, what you already paid, and what you still owe — in under 30 seconds.**

### Who it is for

Someone who:

- Buys groceries regularly (often at the same few shops)
- Sometimes pays cash, sometimes buys on credit / “pay later”
- Sometimes pays part now and part later
- Wants a simple phone app, not a spreadsheet or business ledger

### Who it is not for

- Shop owners managing many customers
- Multi-person household accounts (v1)
- Inventory, recipes, or meal planning
- Full personal finance / bank aggregation

### Product principles

1. **Speed of capture** — Logging a trip should be faster than forgetting it.
2. **Clarity of debt** — “How much do I still owe?” is always one glance away.
3. **Honest simplicity** — Prefer one clear model over clever accounting.
4. **Mobile-first, low-end first** — One thumb, large taps, no clutter.
5. **Trust** — Money numbers must always add up (price = paid + remaining).
6. **Calm personal finance** — Friendly, not corporate CRM / POS.

### Core jobs to be done

| Job | When |
|-----|------|
| Log what I bought (and if I paid) | Leaving the shop or same evening |
| See how much I still owe | Before payday / before next trip |
| Record a payment against what I owe | When I pay the shop (or transfer) |
| Understand spending this week / month | Budgeting, guilt, planning |
| Remember which shop I still owe | When shops allow personal credit |

---

## 2. Conceptual model (product, not code)

### Entities

| Concept | Definition |
|---------|------------|
| **Trip / Purchase entry** | One grocery shopping event (or one simple item in v1) with a total amount, date, optional store, and payment state |
| **Payment** | Money the user paid toward a specific open purchase |
| **Store** | Optional label for where the trip happened |
| **Outstanding balance** | Sum of remaining balances on purchases that are not fully paid |

### Settlement states (user-facing language)

| State | Meaning | Color |
|-------|---------|--------|
| **Paid** | Nothing left to pay on this entry | Green |
| **Partial** | Paid some; still owe some | Amber |
| **On credit** | Paid nothing yet; full amount still owed | Red |

Always true: **Total = Amount paid + Still owing**.

### Design decision: payments attach to a purchase (not a global pot)

**Recommendation for v1: payments are attached to a specific purchase.**

Why:

- Matches real life: “I paid 500 toward last Tuesday’s City Mart bill.”
- Makes partial payments understandable.
- Prevents ambiguity about which debt was cleared.
- Keeps the ledger honest and auditable for a person who argues with a shopkeeper.

**Not for v1:** a single “pay $X toward total outstanding” that auto-allocates across purchases (FIFO/LIFO). That is powerful but confusing and belongs in **v2** as an advanced “Pay down balance” action with clear allocation rules.

**Compromise (v1 UX):** From the ledger, the user picks **which open purchase** they are paying. From purchase detail, “Record payment” is obvious. Optional later: “Pay all open at this store.”

---

## 3. Answers to the ten product questions

### 1. What should the Dashboard show?

A **daily home**, not a report.

**Primary hero (always):**

- **Still owing** (total open credit) — biggest number, emotionally primary
- Short subtext: “Across N open purchases” / “You’re all clear 🎉”

**Secondary (same viewport, smaller):**

- **Spent this month** (or selected period: This week / This month)
- **Paid this month** (money actually paid toward grocery purchases in period)

**Lists / modules:**

- **Needs attention** — up to 3 open (credit/partial) purchases, newest first, tappable
- **Recent activity** — last 3–5 purchases (any status), tappable
- **Quick actions** — Add purchase · Record payment (if any open balance) · View ledger

**Not on dashboard v1:** charts, store rankings, export, settings clutter, “sales” language.

---

### 2. What should happen when the user taps “Add Purchase”?

Open a **focused capture flow** optimized for standing outside a shop.

**Flow:**

1. Land on **Add purchase** full screen (center FAB / nav Add).
2. Fields (v1, single total — see Q3):
   - **What was it?** — free text (e.g. “Weekly groceries”, “Rice + oil”, “Milk”)
   - **Total amount** — required, numeric
   - **Date** — default today
   - **Store** — optional, searchable select + “Add new store”
   - **How much did you pay now?** — default = full total (fast path for fully paid trips); user can lower it
3. **Live summary chip:** “Paid · Partial · On credit” based on paid vs total
4. Primary CTA: **Save**
5. On success: toast “Saved” → navigate to **Purchase detail** (or Dashboard if we want fewer steps; prefer detail once so user can confirm)

**Fast paths:**

- Paid in full: leave “paid now” = total → one tap Save  
- Full credit: set paid now = 0  
- Partial: enter paid amount  

**Keyboard / UX:** large numeric fields; amount keyboard; minimal required fields (name + total).

---

### 3. Multiple items or one item initially?

**v1: one line per entry** (a single description + one total amount).

Reasons:

- 90% of use is “I spent 2,400 at City Mart today,” not line-item SKUs.
- Multi-item carts add UI, tax, edit complexity, and slow capture.
- Users can write “Rice, oil, eggs” in the description if they care.

**v2:** multi-item trips (line items under one purchase/trip) for people who want item-level history.

Do **not** block v1 on multi-item.

---

### 4. How should partial payments work?

**Model:**

- Purchase has `total`, `amountPaid`, `remaining = total − amountPaid`
- Status derived from remaining / paid
- Each payment is a dated event with amount (+ optional note)

**UX for recording a partial payment:**

1. Open purchase that still has remaining > 0  
2. Tap **Record payment**  
3. Enter amount (default = remaining, so full payoff is one tap)  
4. Date default today; optional note (“Cash”, “JazzCash”)  
5. Validation: 0 < amount ≤ remaining  
6. Save → remaining updates; if 0 → status Paid  

**History:** Purchase detail shows a chronological list of payments.

**Editing:** v1 can allow delete payment (with recompute) or only add; prefer add-only in first ship if edit is risky.

---

### 5. Payments attached to purchase vs reduce global balance?

**v1: attach to a purchase** (see §2).

Global “reduce total outstanding” without choosing a purchase is **v2**, only if:

- User sees allocation preview (“$50 → oldest open at City Mart”)
- Rules are explicit (e.g. oldest debt first)

Until then: always pick a purchase (or start from that purchase’s detail).

---

### 6. How should the Credit Ledger behave?

The ledger is the **debt workspace**, not a full history dump.

**Default filter:** show only **open balances** (partial + on credit).  
**Toggle / segments:** Open · Paid · All (Open default).

**Each row shows:**

- Description  
- Store (if any) · date  
- Total · Paid · **Left** (emphasized)  
- Status chip  

**Actions:**

- Tap row → Purchase detail  
- Primary secondary action (optional swipe or button): **Pay**  

**Sort:** highest remaining first (urgency) *or* newest first — recommend **highest remaining first** for “what should I clear?”; provide newest as alternative later.

**Empty state (open):** “You’re all clear. Nothing owed right now.” + CTA Add purchase if desired.

---

### 7. What statistics belong on the dashboard?

**v1 only:**

| Metric | Why |
|--------|-----|
| Still owing | Core product job |
| Spent (week/month) | Awareness |
| Paid (week/month) | Progress / cash outflow |
| Open purchase count | Context under “still owing” |

**Not v1:** average ticket, credit ratio charts, store pie charts, YoY, streak gamification (maybe later).

Period control: **This week / This month / All** — affects spent/paid, not necessarily “still owing” (still owing is always **current** total open, independent of period).

**Important rule:** “Still owing” is a **live balance**, not filtered by week (unless user filters the ledger list). Dashboard period filters historical spend/paid only.

---

### 8. What should Reports contain?

Reports = **reflection**, slower than Dashboard.

**v1 (minimal, still useful):**

- Period selector (week / month / all)  
- Total spent, total paid, still owing (snapshot)  
- Breakdown by status (paid / partial / credit counts)  
- **Top stores by spend** (list, not fancy chart) — only if ≥1 store used  
- Optional: simple bar or progress for paid vs spent in period  

**v2:**

- Time series (spend per day/week)  
- Owed by store  
- Export CSV  
- Compare last month  

If time is short for v1 implementation: **merge Reports into Dashboard** and keep `/reports` as a slightly deeper page later. Product-wise, keep Reports as a distinct “More” destination so Home stays uncluttered.

---

### 9. Should Stores exist from day one?

**Yes, but lightly — as an optional field and a simple list, not a CRM module.**

**v1 store capabilities:**

- Optional store on add purchase  
- Typeahead / pick from existing + create inline (“City Mart”)  
- Stores list under More: name, # purchases, amount still owed at that store  
- No store “detail CRM” required in first ship; tappable filter into purchases later  

**Why day one:** credit is often **per shop**; without store labels, “what do I owe City Mart?” is impossible.

**What to defer:** store phone numbers, maps, visit schedules, multi-branch, store logos.

---

### 10. Version 1 vs Version 2

#### Version 1 — “Daily driver” (ship-worthy personal tool)

Must:

- Add purchase (single description + total, optional store, paid-now amount)  
- Dashboard: still owing + spent/paid period + needs attention + recent  
- Credit ledger: open balances, pay from here  
- Purchase detail: status, remaining, payment history, record payment  
- Payments list (history)  
- Stores as optional tags + simple list  
- Week/month filters where relevant  
- Empty, loading, error states everywhere  
- Local mock → path to persistence (localStorage or Supabase)  
- Mobile-first bottom nav  

Should not block v1:

- Multi-item lines  
- Auto-allocate payments  
- Charts  
- Auth (if single-device mock)  
- Edit/delete sophistication  
- Receipts / OCR  
- Multi-currency  
- Household sharing  

#### Version 2 — “Best-in-class personal grocery credit”

- Multi-item trips  
- Pay-down with allocation rules  
- Rich reports & CSV  
- Reminders (“You still owe City Mart $X”)  
- Recurring “usual shops”  
- Attach photo of handwritten khata / receipt  
- Offline-first + sync  
- Auth + multi-device  
- Budgets / monthly grocery cap  
- Soft archive, search, tags  

---

## 4. Information architecture

### Bottom navigation (v1)

| Tab | Role |
|-----|------|
| **Home** | Dashboard |
| **Purchases** | Full history |
| **Add** (center) | Capture flow |
| **Ledger** | Open credit workspace |
| **More** | Payments, Stores, Reports, Settings |

Rationale: Home for glance, Ledger for debt work, Add always reachable, Purchases for history, More for secondary.

### Secondary (under More)

- Payments  
- Stores  
- Reports  
- Settings (data mode, about, future: export, account)

### Key screens map

```
Home
 ├─→ Add purchase
 ├─→ Purchase detail → Record payment
 ├─→ Ledger → Purchase detail → Record payment
 └─→ Purchases → Purchase detail

More
 ├─ Payments
 ├─ Stores → (v1.1) purchases filtered by store
 ├─ Reports
 └─ Settings
```

---

## 5. Screen-by-screen specification

### 5.1 Dashboard (Home)

| | |
|--|--|
| **Purpose** | Answer “What do I owe?” and “What did I spend lately?” in one glance; jump to action. |
| **User goals** | Check open credit; see recent spend; add purchase; pay something down. |
| **Information** | Live **Still owing**; period **Spent** / **Paid**; open count; up to 3 “Needs attention” rows; up to 5 recent purchases; period control (week/month). |
| **Actions** | Change period; tap purchase; Add purchase; Record payment (if owing); links to Ledger / Purchases. |
| **Navigation** | Bottom tab Home; in-screen deep links. |
| **Empty state** | First-run: “Track groceries and credit in one place.” CTA: Add your first purchase. All clear: celebrate + spent still shows. |
| **Loading** | Skeleton for hero + list rows (not a blank spinner-only page). |
| **Future** | Mini chart; “Owed by store” strip; pay-down shortcut. |

---

### 5.2 Add purchase

| | |
|--|--|
| **Purpose** | Capture a trip/total in &lt; 30 seconds. |
| **User goals** | Log total, optional store, how much paid now. |
| **Information** | Form fields + live status preview (Paid / Partial / On credit) + remaining preview. |
| **Actions** | Save; cancel/back; create store inline; clear paid to zero. |
| **Navigation** | From center Add; success → Purchase detail (preferred) or Home. |
| **Empty state** | N/A (form). Empty store list: “No stores yet — type a name or skip.” |
| **Loading** | Disable Save + button loading; store list skeleton if loading stores. |
| **Future** | Multi-item; duplicate last trip; voice input; receipt photo. |

**Field rules (v1):**

- Description: required, max ~80 chars  
- Total: required, &gt; 0  
- Paid now: 0 … total, default = total  
- Date: required, default today  
- Store: optional  

---

### 5.3 Purchases (history)

| | |
|--|--|
| **Purpose** | Browse everything logged, not only debt. |
| **User goals** | Find a past trip; open detail; filter by time/status. |
| **Information** | List: description, store, date, total, status; filters week/month/all + status. |
| **Actions** | Tap → detail; optional search (v1.1); Add via nav. |
| **Navigation** | Bottom tab Purchases. |
| **Empty state** | “No purchases yet.” CTA Add purchase. Filtered empty: “Nothing in this period.” |
| **Loading** | List skeletons; keep previous list dimmed on filter change. |
| **Future** | Search; filter by store; bulk export. |

---

### 5.4 Purchase detail

| | |
|--|--|
| **Purpose** | Single source of truth for one entry: money math + history. |
| **User goals** | See remaining; record payment; understand timeline. |
| **Information** | Description, store, date, total, paid, remaining, status; payment list (date, amount, note); notes. |
| **Actions** | Record payment (if remaining &gt; 0); edit (v1.1); delete (v1.1 with confirm). |
| **Navigation** | From lists; back to previous. |
| **Empty payments** | “No payments yet.” If on credit: CTA Record payment. |
| **Loading** | Detail skeleton. |
| **Future** | Attach photo; share summary text to WhatsApp. |

**This screen is required for v1** even if not fully built yet — product-critical for partial payments.

---

### 5.5 Record payment (sheet or page)

| | |
|--|--|
| **Purpose** | Pay down one open purchase safely. |
| **User goals** | Enter how much they paid today toward that bill. |
| **Information** | Purchase summary (name, remaining); amount; date; note. |
| **Actions** | Save; cancel; “Pay full remaining” preset. |
| **Navigation** | From detail or ledger row. Success → detail with updated numbers. |
| **Empty / errors** | Amount validation messages; remaining exceeded. |
| **Loading** | Saving state on button. |
| **Future** | Split payment methods; auto-allocate. |

---

### 5.6 Credit ledger

| | |
|--|--|
| **Purpose** | Work through what you still owe. |
| **User goals** | Prioritize debts; open a bill; pay. |
| **Information** | Open (default) list with remaining emphasized; period optional for “when bought”; status segments Open / Paid / All. |
| **Actions** | Tap detail; Pay shortcut; filter. |
| **Navigation** | Bottom tab Ledger. |
| **Empty (open)** | “You’re all clear.” Secondary: View all purchases. |
| **Loading** | List skeletons. |
| **Future** | Sort controls; group by store; total owed sticky footer. |

**Sticky footer (recommended v1):** “Total still owing: $X” always visible on ledger.

---

### 5.7 Payments (history)

| | |
|--|--|
| **Purpose** | See money that left your pocket toward grocery credit. |
| **User goals** | Confirm a payment was logged; audit by week/month. |
| **Information** | Amount, date, linked purchase description, store, note; period filter. |
| **Actions** | Tap → purchase detail (v1); filters. |
| **Navigation** | More → Payments. |
| **Empty** | “No payments yet. When you pay down credit, it shows up here.” |
| **Loading** | List skeletons. |
| **Future** | Export; payment method tags. |

---

### 5.8 Stores

| | |
|--|--|
| **Purpose** | Lightweight list of places you shop — context for credit and spend. |
| **User goals** | See where you owe; jump to that shop’s activity (v1.1). |
| **Information** | Store name; purchase count; still owing at store; optional notes. |
| **Actions** | Search; tap store (v1: show summary sheet or filtered purchases; if not ready, display-only list is OK for first cut). |
| **Navigation** | More → Stores; also created from Add purchase. |
| **Empty** | “Stores appear when you add them on a purchase.” |
| **Loading** | List skeletons. |
| **Future** | Store detail; map; reminders per store. |

**v1 product rule:** Stores must exist as a **field** on purchases day one; a dedicated Stores screen can be simple.

---

### 5.9 Reports

| | |
|--|--|
| **Purpose** | Reflect on spending patterns without cluttering Home. |
| **User goals** | “How much did I spend this month?” “Where does money go?” |
| **Information** | Period spent/paid; open balance snapshot; status mix; top stores by spend. |
| **Actions** | Change period; navigate to store/purchases (optional). |
| **Navigation** | More → Reports. |
| **Empty** | “Add a few purchases to unlock reports.” |
| **Loading** | Card skeletons. |
| **Future** | Charts, CSV, budgets, comparisons. |

---

### 5.10 Settings / More

| | |
|--|--|
| **Purpose** | Secondary navigation + app trust/settings. |
| **User goals** | Reach Payments/Stores/Reports; understand data mode. |
| **Information** | Links; data source (mock / synced); version; future account. |
| **Actions** | Navigate; later: export, clear data, theme, currency. |
| **Navigation** | Bottom tab More. |
| **Empty** | N/A. |
| **Loading** | N/A. |
| **Future** | Auth, backup, currency, notifications. |

---

## 6. Primary user journeys

### Journey A — Fully paid trip (most common happy path)

1. Leave shop, open app → **Add**  
2. “Weekly groceries”, total 45.00, store City Mart, paid now 45.00  
3. Status preview: **Paid** → Save  
4. See detail confirmation → Home later shows spend, not debt  

### Journey B — Full credit (khata / tab)

1. Add purchase, paid now **0**  
2. Status **On credit**, remaining = total  
3. Home “Still owing” increases; appears under Needs attention  
4. Later: Ledger → Pay full remaining → Paid  

### Journey C — Partial payment

1. Add purchase total 100, paid now 40 → **Partial**, remaining 60  
2. Next week: Purchase detail → Record payment 60 → Paid  
3. Payments list shows both payment events  

### Journey D — “How much do I still owe?”

1. Open Home  
2. Read hero **Still owing**  
3. Optional: open Ledger for breakdown  
4. Optional: pay from Needs attention  

### Journey E — First launch

1. Empty dashboard with one clear CTA  
2. First purchase teaches the model (status preview)  
3. No forced tutorial walls; optional one-time tip: “Paid now can be less than total if you bought on credit.”

---

## 7. Content & tone

| Prefer | Avoid |
|--------|--------|
| Still owing | Outstanding receivables |
| Paid / On credit / Partial | Settled / AR / ledger entry |
| Add purchase | Create transaction |
| Record payment | Post payment |
| Your spending | Sales / revenue |
| Store | Customer / client |

Microcopy should feel like a helpful friend, not accounting software.

---

## 8. Interaction & visual UX guidelines

- **One primary action per screen** (Save, Pay, Add)  
- **Sticky debt number** on Home and Ledger  
- Status chips always color-consistent  
- Touch targets ≥ 44px; bottom nav comfortable for one thumb  
- Avoid nested tabs; use segmented controls sparingly  
- Prefer bottom sheets for Record payment on mobile  
- Numbers: locale currency formatting; right-align money in lists  
- No gamification in v1  

---

## 9. Edge cases & rules

1. Paid now cannot exceed total.  
2. Payment cannot exceed remaining.  
3. Deleting a purchase (if allowed) must handle linked payments (block or cascade — product: **block delete if payments exist** until v2).  
4. Store rename updates display everywhere (identity by id).  
5. Purchases without store are valid (“market stall”).  
6. “Still owing” ignores period filter.  
7. Zero-total purchases not allowed.  
8. Future dates: allow (prepaid) or clamp to today — recommend **allow** with no drama.  

---

## 10. Success metrics (product quality)

A good v1 if a real user can:

1. Log a paid trip in under 30 seconds  
2. Answer “What do I still owe?” in under 5 seconds from cold open  
3. Record a partial payoff without confusion  
4. Find last week’s City Mart trip  
5. Never see numbers that don’t add up  

---

## 11. Implementation guidance (for later — not this design pass)

When building against this spec, prioritize in this order:

1. **Purchase detail + Record payment** (unlocks the product)  
2. **Dashboard hero = still owing** + needs attention  
3. **Ledger defaults to open balances** + sticky total  
4. **Add purchase** polish (defaults, live status, optional store create)  
5. **Payments history** accuracy  
6. **Stores** light list  
7. **Reports** minimal  
8. Persistence (localStorage / Supabase)

Do not expand into multi-item or auto-allocation until the above feels daily-usable.

---

## 12. Open product decisions (resolve only if they block build)

| Topic | Recommendation |
|-------|----------------|
| Currency | Single currency in v1 (user locale or fixed setting in Settings later) |
| Edit purchase | v1.1; v1 add-only + pay is enough |
| Soft delete | v1.1 |
| Household / shared | v2+ |
| Notifications | v2 |

---

## 13. Summary

This product wins by making **personal grocery credit** as easy as a notes app, with **honest money math** and a Home screen that always answers **how much you still owe**.

v1 is a **capture + debt workspace**, not a business suite. Stores are optional context. Payments hang off purchases. Multi-item and smart allocation wait for v2.
