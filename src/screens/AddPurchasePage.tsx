"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import {
  Button,
  Card,
  Input,
  Page,
  PageHeader,
  Section,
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
import { formatCurrency } from "@/utils/format";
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
    <Page>
      <PageHeader
        title="New purchase"
        subtitle="Log a shopping trip like a receipt"
      />

      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
        noValidate
      >
        {/* Trip meta */}
        <Card className="space-y-3">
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
            <p className="text-xs text-ink-muted">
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
        </Card>

        {/* Items */}
        <Section title="Items on this receipt">
          <Card className="space-y-3">
            {items.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No items yet. Add groceries below.
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
                {items.map((item) => (
                  <li
                    key={item.localId}
                    className="flex items-center gap-2 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-medium text-ink">
                        {item.name}
                      </p>
                      {item.quantity !== 1 ? (
                        <p className="text-xs text-ink-muted">
                          {qtyUnitLabel(item.quantity, item.unitPrice)}
                        </p>
                      ) : null}
                    </div>
                    <p className="shrink-0 text-sm font-medium tabular-nums text-ink">
                      {formatCurrency(item.price)}
                    </p>
                    <button
                      type="button"
                      className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => startEditItem(item)}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.localId)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-2 border-t border-line pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {editingId ? "Edit item" : "Add item"}
              </p>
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
                <p className="text-xs text-ink-muted">
                  Line total{" "}
                  <span className="font-semibold tabular-nums text-ink">
                    {formatCurrency(draftLineTotal)}
                  </span>
                </p>
              ) : null}
              {itemError ? (
                <p className="text-xs text-danger" role="alert">
                  {itemError}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={handleAddOrUpdateItem}
                >
                  <Plus className="size-4" aria-hidden />
                  {editingId ? "Update item" : "Add item"}
                </Button>
                {editingId ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={resetItemDraft}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            </div>
          </Card>
        </Section>

        {/* Totals + payment */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-ink-muted">
                Running total
              </p>
              <p className="money-display mt-1 text-3xl text-ink sm:text-4xl">
                {formatCurrency(totalAmount)}
              </p>
              <p className="mt-0.5 text-xs text-ink-subtle">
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
            <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-md)] bg-surface-muted p-3 text-sm">
              <div>
                <p className="text-xs text-ink-muted">Paid now</p>
                <p className="font-semibold text-ink">
                  {formatCurrency(amountPaidPreview)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-ink-muted">Still owing</p>
                <p className="font-semibold text-warning">
                  {formatCurrency(remainingPreview)}
                </p>
              </div>
            </div>
          ) : null}
        </Card>

        {formError ? (
          <p
            className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {formError}
          </p>
        ) : null}

        <Button
          type="submit"
          fullWidth
          size="lg"
          disabled={submitting || items.length === 0 || !ready}
        >
          {submitting ? "Saving…" : "Save purchase"}
        </Button>
      </form>
    </Page>
  );
}
