"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import {
  Button,
  Group,
  Input,
  Money,
  Page,
  ScreenHeader,
  SegmentedControl,
  Select,
  StatusBadge,
} from "@/components/ui";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { CACHE_STALE_MS, cacheKey, invalidateFinancialCaches } from "@/lib/session-cache";
import { getStores } from "@/services";
import { createPurchaseAction } from "@/app/actions/purchases";
import type { PaymentMode } from "@/types";
import { deriveStatus, roundMoney, sumItemPrices } from "@/utils/money";
import { formatQty, qtyUnitLabel } from "@/utils/purchase";

type DraftItem = {
  localId: string;
  name: string;
  /** Units bought — decimals allowed (e.g. 0.5 kg). */
  quantity: number;
  /** ₹ per unit. */
  unitPrice: number;
  /** Line total = quantity × unitPrice. */
  price: number;
};

const PAYMENT_MODE_OPTIONS: { value: PaymentMode; label: string }[] = [
  { value: "paid", label: "Paid" },
  { value: "partial", label: "Partial" },
  { value: "credit", label: "Credit" },
];

const NEW_STORE_VALUE = "__new__";

function newLocalId(): string {
  return `local_${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Creation screen — always shows the full receipt builder.
 * Store list is optional context; an empty store list must never hide the form.
 */
export function AddPurchasePage() {
  const router = useRouter();
  const { ready } = useAuth();

  // Optional: populate store dropdown. Not required to show the form.
  const stores = useAsync(() => getStores(), [], {
    enabled: ready,
    cacheKey: cacheKey("stores"),
    staleMs: CACHE_STALE_MS.stores,
  });
  const storeList = stores.data ?? [];

  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [storeChoice, setStoreChoice] = useState("");
  const [newStoreName, setNewStoreName] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);

  const [draftName, setDraftName] = useState("");
  const [draftQty, setDraftQty] = useState("1");
  const [draftUnitPrice, setDraftUnitPrice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [paymentMode, setPaymentMode] = useState<PaymentMode>("paid");
  const [partialPaid, setPartialPaid] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [itemError, setItemError] = useState<string | null>(null);

  const totalAmount = useMemo(() => sumItemPrices(items), [items]);

  const draftLineTotal = useMemo(() => {
    const qty = Number(draftQty);
    const unit = Number(draftUnitPrice);
    return qty > 0 && unit > 0 ? roundMoney(qty * unit) : null;
  }, [draftQty, draftUnitPrice]);

  const amountPaidPreview = useMemo(() => {
    if (paymentMode === "paid") return totalAmount;
    if (paymentMode === "credit") return 0;
    const n = Number(partialPaid);
    return Number.isFinite(n) ? roundMoney(n) : 0;
  }, [paymentMode, partialPaid, totalAmount]);

  const remainingPreview = useMemo(
    () => roundMoney(Math.max(0, totalAmount - amountPaidPreview)),
    [totalAmount, amountPaidPreview],
  );

  const statusPreview = useMemo(
    () => deriveStatus(totalAmount, amountPaidPreview),
    [totalAmount, amountPaidPreview],
  );

  function resetItemDraft() {
    setDraftName("");
    setDraftQty("1");
    setDraftUnitPrice("");
    setEditingId(null);
    setItemError(null);
  }

  function handleAddOrUpdateItem() {
    setItemError(null);
    const name = draftName.trim();
    const qty = Number(draftQty);
    const unit = Number(draftUnitPrice);

    if (!name) {
      setItemError("Enter an item name.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setItemError("Quantity must be greater than zero.");
      return;
    }
    if (!(unit > 0)) {
      setItemError("Enter a unit price greater than zero.");
      return;
    }

    const item: DraftItem = {
      localId: editingId ?? newLocalId(),
      name,
      quantity: qty,
      unitPrice: roundMoney(unit),
      price: roundMoney(qty * unit),
    };

    if (editingId) {
      setItems((prev) =>
        prev.map((existing) =>
          existing.localId === editingId ? item : existing,
        ),
      );
    } else {
      setItems((prev) => [...prev, item]);
    }
    resetItemDraft();
  }

  function startEditItem(item: DraftItem) {
    setEditingId(item.localId);
    setDraftName(item.name);
    setDraftQty(formatQty(item.quantity));
    setDraftUnitPrice(String(item.unitPrice));
    setItemError(null);
  }

  function removeItem(localId: string) {
    setItems((prev) => prev.filter((i) => i.localId !== localId));
    if (editingId === localId) resetItemDraft();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (items.length === 0) {
      setFormError("Add at least one grocery item to this purchase.");
      return;
    }

    if (!date) {
      setFormError("Pick a purchase date.");
      return;
    }

    if (storeChoice === NEW_STORE_VALUE && !newStoreName.trim()) {
      setFormError("Enter a store name, or choose an existing store.");
      return;
    }

    setSubmitting(true);

    const result = await createPurchaseAction({
      date,
      storeId:
        storeChoice && storeChoice !== NEW_STORE_VALUE
          ? storeChoice
          : undefined,
      newStoreName:
        storeChoice === NEW_STORE_VALUE ? newStoreName.trim() : undefined,
      items: items.map((i) => ({
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      paymentMode,
      amountPaid: paymentMode === "partial" ? Number(partialPaid) : undefined,
      notes: notes || undefined,
    });

    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    invalidateFinancialCaches();
    router.push(`/purchases/${result.data.id}`);
  }

  return (
    <Page className="velto-page">
      <ScreenHeader
        title="New purchase"
        subtitle="Log a shopping trip like a receipt"
      />

      <form
        className="velto-compose"
        onSubmit={handleSubmit}
        aria-busy={submitting || undefined}
        noValidate
      >
        <Group label="Trip" className="!mb-0" bodyClassName="space-y-3 p-4">
          <Input
            label="Date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <Select
            label="Store (optional)"
            name="store"
            value={storeChoice}
            onChange={(e) => setStoreChoice(e.target.value)}
            disabled={stores.isLoading}
          >
            <option value="">
              {stores.isLoading ? "Loading stores…" : "No store"}
            </option>
            {storeList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value={NEW_STORE_VALUE}>+ Add new store…</option>
          </Select>

          {stores.error ? (
            <p className="text-xs leading-snug text-ink-muted">
              Couldn’t load stores. You can still add a new store name below or
              skip.
            </p>
          ) : null}

          {storeChoice === NEW_STORE_VALUE ? (
            <Input
              label="New store name"
              name="newStoreName"
              placeholder="e.g. City Mart"
              value={newStoreName}
              onChange={(e) => setNewStoreName(e.target.value)}
              autoComplete="organization"
            />
          ) : null}

          <Input
            label="Notes"
            name="notes"
            placeholder="Optional"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Group>

        <Group label="Items" className="velto-compose-items !mb-0">
          {items.length === 0 ? (
            <p className="px-4 py-5 text-sm leading-snug text-ink-muted">
              No items yet. Add groceries below — each line becomes part of the
              receipt.
            </p>
          ) : (
            <ul className="grouped-list">
              {items.map((item) => (
                <li
                  key={item.localId}
                  className="flex items-center gap-1 py-2 pr-1 pl-4"
                >
                  <div className="min-w-0 flex-1 text-left">
                    <p className="truncate text-[15px] font-medium text-ink">
                      {item.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {qtyUnitLabel(item.quantity, item.unitPrice)}
                    </p>
                  </div>
                  <Money
                    amount={item.price}
                    splitDecimals={false}
                    className="shrink-0 text-[14px] font-semibold text-ink"
                  />
                  <button
                    type="button"
                    className="tap flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    aria-label={`Edit ${item.name}`}
                    onClick={() => startEditItem(item)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="tap flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.localId)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-line p-4">
            <div className="mb-3 flex min-h-6 items-center justify-between gap-2">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
                {editingId ? "Edit item" : "Add item"}
              </p>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetItemDraft}
                  className="-my-2 inline-flex min-h-11 items-center text-[13px] font-semibold text-brand-600"
                >
                  Cancel
                </button>
              ) : null}
            </div>

            <div className="space-y-3">
              <Input
                label="Item name"
                name="draftName"
                placeholder="e.g. Basmati rice"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                autoComplete="off"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Quantity"
                  name="draftQty"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="1"
                  value={draftQty}
                  onChange={(e) => setDraftQty(e.target.value)}
                  hint="Decimals OK — 0.5 kg"
                />
                <Input
                  label="Unit price (₹)"
                  name="draftUnitPrice"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={draftUnitPrice}
                  onChange={(e) => setDraftUnitPrice(e.target.value)}
                />
              </div>

              {draftLineTotal ? (
                <p className="text-[13px] text-ink-muted">
                  Line total{" "}
                  <Money
                    amount={draftLineTotal}
                    splitDecimals={false}
                    className="font-semibold text-ink"
                  />
                </p>
              ) : null}

              {itemError ? (
                <p className="text-xs font-medium text-danger" role="alert">
                  {itemError}
                </p>
              ) : null}

              <Button
                type="button"
                variant="secondary"
                fullWidth
                onClick={handleAddOrUpdateItem}
              >
                <Plus className="size-4" aria-hidden />
                {editingId ? "Update item" : "Add item"}
              </Button>
            </div>
          </div>
        </Group>

        <Group label="Payment" className="velto-compose-payment !mb-0" bodyClassName="space-y-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-ink-muted">
                Running total
              </p>
              <Money
                amount={totalAmount}
                className="velto-display mt-1"
              />
              <p className="mt-0.5 text-[12px] text-ink-subtle">
                {items.length === 0
                  ? "Add items to continue"
                  : `${items.length} item${items.length === 1 ? "" : "s"}`}
              </p>
            </div>
            {totalAmount > 0 ? (
              <StatusBadge status={statusPreview} />
            ) : null}
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">
              Payment status
            </p>
            <SegmentedControl
              ariaLabel="Payment status"
              options={PAYMENT_MODE_OPTIONS}
              value={paymentMode}
              onChange={setPaymentMode}
            />
          </div>

          {paymentMode === "partial" ? (
            <Input
              label="Amount already paid (₹)"
              name="partialPaid"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={partialPaid}
              onChange={(e) => setPartialPaid(e.target.value)}
              hint="Must be less than the total"
            />
          ) : null}

          {totalAmount > 0 ? (
            <dl className="grid grid-cols-2 gap-3 rounded-[var(--radius-lg)] bg-surface-sunken p-3">
              <div className="min-w-0">
                <dt className="text-[12px] text-ink-muted">Paid now</dt>
                <dd className="mt-0.5 min-w-0">
                  <Money
                    amount={amountPaidPreview}
                    splitDecimals={false}
                    className="text-[14px] font-semibold text-ink"
                  />
                </dd>
              </div>
              <div className="min-w-0 text-right">
                <dt className="text-[12px] text-ink-muted">Still owing</dt>
                <dd className="mt-0.5 min-w-0">
                  <Money
                    amount={remainingPreview}
                    splitDecimals={false}
                    className="text-[14px] font-semibold text-warning"
                  />
                </dd>
              </div>
            </dl>
          ) : null}
        </Group>

        <div className="velto-compose-submit sticky bottom-[var(--bottom-nav-clearance)] z-20 space-y-2 pt-1">
          {formError ? (
            <p
              className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger"
              role="alert"
            >
              {formError}
            </p>
          ) : null}
          <Button
            type="submit"
            fullWidth
            size="lg"
            className="velto-cta"
            disabled={submitting || items.length === 0 || !ready}
          >
            {submitting ? "Saving…" : "Save purchase"}
          </Button>
        </div>
      </form>
    </Page>
  );
}
