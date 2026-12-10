"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Group,
  Money,
  Page,
  StatusBadge,
} from "@/components/ui";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { EditPurchaseSheet } from "@/components/purchases/EditPurchaseSheet";
import { RecordPaymentSheet } from "@/components/purchases/RecordPaymentSheet";
import { PurchaseDetailDataSkeleton } from "@/components/skeletons";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { CACHE_STALE_MS, cacheKey, invalidateFinancialCaches } from "@/lib/session-cache";
import { getPurchaseDetail, getStores, ok } from "@/services";
import { deletePurchaseAction } from "@/app/actions/purchases";
import { deletePaymentAction } from "@/app/actions/payments";
import type { PurchaseDetail, Store } from "@/types";
import { formatDate, formatShortDate } from "@/utils/format";
import { purchaseLabel, qtyUnitLabel } from "@/utils/purchase";

export function PurchaseDetailPage({
  initialData,
}: {
  initialData?: PurchaseDetail;
} = {}) {
  const router = useRouter();
  const params = useParams();
  const purchaseId =
    typeof params.purchaseId === "string" ? params.purchaseId : "";
  const { ready } = useAuth();
  const detail = useAsync(() => getPurchaseDetail(purchaseId), [purchaseId], {
    initialData,
    cacheKey: cacheKey("purchase", purchaseId),
    staleMs: CACHE_STALE_MS.purchaseDetail,
    enabled: ready,
  });

  const [payOpen, setPayOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  // Stores only needed for the edit sheet — skip network on view-only.
  const stores = useAsync(
    () => (editOpen ? getStores() : Promise.resolve(ok<Store[]>([]))),
    [editOpen],
    {
      enabled: ready,
      cacheKey: editOpen ? cacheKey("stores") : undefined,
      staleMs: CACHE_STALE_MS.stores,
    },
  );
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);
  const [deletingPay, setDeletingPay] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const title = detail.data
    ? purchaseLabel(detail.data.purchase)
    : "Purchase";
  useDocumentTitle(title);

  async function handleDeletePurchase() {
    setDeleting(true);
    setActionError(null);
    const result = await deletePurchaseAction(purchaseId);
    setDeleting(false);
    if (!result.ok) {
      setActionError(result.error);
      setDeleteOpen(false);
      return;
    }
    invalidateFinancialCaches();
    router.replace("/purchases");
  }

  async function handleDeletePayment() {
    if (!paymentToDelete) return;
    setDeletingPay(true);
    setActionError(null);
    const result = await deletePaymentAction(paymentToDelete, purchaseId);
    setDeletingPay(false);
    setPaymentToDelete(null);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    invalidateFinancialCaches();
    detail.reload();
  }

  return (
    <Page className="velto-page">
      <AsyncContent
        state={detail}
        loadingLabel="Loading purchase…"
        loadingFallback={<PurchaseDetailDataSkeleton />}
        emptyTitle="Purchase not found"
        emptyDescription="This trip may have been removed."
        emptyActionLabel="Back to purchases"
        onEmptyAction={() => router.push("/purchases")}
      >
        {(data) => {
          const { purchase, payments } = data;
          const canPay = purchase.balanceRemaining > 0;

          return (
            <>
              <div className="mb-4 flex items-center justify-between gap-2">
                <Link
                  href="/purchases"
                  className="inline-flex min-h-10 items-center gap-1 text-[13px] font-semibold text-brand-600"
                >
                  <ArrowLeft className="size-4" aria-hidden /> Purchases
                </Link>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-h-11 min-w-11 px-0"
                    aria-label="Edit purchase"
                    onClick={() => setEditOpen(true)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-h-11 min-w-11 px-0"
                    aria-label="Delete purchase"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="size-4 text-danger" aria-hidden />
                  </Button>
                </div>
              </div>

              {actionError ? (
                <p
                  className="mb-4 rounded-[var(--radius-md)] bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger"
                  role="alert"
                >
                  {actionError}
                </p>
              ) : null}

              <div className="velto-split velto-detail">
                <div>
                  <header className="velto-receipt mb-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.04em] text-ink [overflow-wrap:anywhere]">
                          {purchase.storeName ?? purchaseLabel(purchase)}
                        </h1>
                        <p className="mt-1 text-[13px] text-ink-muted">
                          {formatDate(purchase.date)}
                        </p>
                      </div>
                      <StatusBadge status={purchase.status} />
                    </div>

                    <Money
                      amount={purchase.totalAmount}
                      className="velto-display mt-5"
                    />
                    <p className="mt-1 text-[13px] text-ink-muted">
                      {purchase.items.length}{" "}
                      {purchase.items.length === 1 ? "item" : "items"}
                      {purchase.storeName ? ` · ${purchaseLabel(purchase)}` : ""}
                    </p>

                    <dl className="velto-receipt-rule mt-5 grid grid-cols-2 divide-x divide-line pt-4">
                      <div className="min-w-0 px-3 first:pl-0">
                        <dt className="text-[12px] font-medium text-ink-muted">
                          Paid
                        </dt>
                        <dd className="mt-1 min-w-0">
                          <Money
                            amount={purchase.amountPaid}
                            splitDecimals={false}
                            className="text-[15px] font-semibold text-success"
                          />
                        </dd>
                      </div>
                      <div className="min-w-0 px-3 first:pl-0">
                        <dt className="text-[12px] font-medium text-ink-muted">
                          Remaining
                        </dt>
                        <dd className="mt-1 min-w-0">
                          {canPay ? (
                            <Money
                              amount={purchase.balanceRemaining}
                              splitDecimals={false}
                              className="text-[15px] font-semibold text-warning"
                            />
                          ) : (
                            <span className="text-[15px] font-semibold text-success">
                              Settled
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </header>

                  {purchase.notes ? (
                    <Group label="Note">
                      <p className="px-4 py-3.5 text-sm leading-relaxed text-ink">
                        {purchase.notes}
                      </p>
                    </Group>
                  ) : null}

                </div>
                <div>
                  <Group label="Items">
                    <ul className="grouped-list">
                      {purchase.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-3 px-4 py-3 text-left"
                        >
                          <div className="min-w-0">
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
                            className="shrink-0 text-[14px] font-medium text-ink"
                          />
                        </li>
                      ))}
                    </ul>
                    <div className="velto-receipt-rule flex items-center justify-between gap-3 bg-surface-sunken px-4 py-3">
                      <span className="text-[13px] font-semibold text-ink-muted">
                        Total
                      </span>
                      <Money
                        amount={purchase.totalAmount}
                        splitDecimals={false}
                        className="text-[15px] font-semibold text-ink"
                      />
                    </div>
                  </Group>

                  <Group
                    label="Payments"
                    action={
                      payments.length > 0 ? (
                        <span className="text-[12px] font-medium tabular-nums text-ink-muted">
                          {payments.length}
                        </span>
                      ) : undefined
                    }
                  >
                    {payments.length === 0 ? (
                      <div className="px-4 py-5">
                        <p className="text-sm font-medium text-ink">
                          No payments yet
                        </p>
                        {canPay ? (
                          <p className="mt-1 text-[13px] leading-snug text-ink-muted">
                            Record a payment below to reduce what you still owe.
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <ul className="grouped-list">
                        {payments.map((pay) => (
                          <li
                            key={pay.id}
                            className="flex items-center justify-between gap-2 py-2.5 pr-1 pl-4 text-left"
                          >
                            <div className="min-w-0">
                              <Money
                                amount={pay.amount}
                                splitDecimals={false}
                                className="text-[15px] font-semibold text-ink"
                              />
                              <p className="mt-0.5 truncate text-xs text-ink-muted">
                                {formatShortDate(pay.date)}
                                {pay.note ? ` · ${pay.note}` : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="tap flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-subtle hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                              aria-label="Delete payment"
                              onClick={() => setPaymentToDelete(pay.id)}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Group>

                  {canPay ? (
                    <div className="sticky bottom-[var(--bottom-nav-clearance)] z-20 pt-1">
                      <Button
                        fullWidth
                        size="lg"
                        className="velto-cta"
                        onClick={() => setPayOpen(true)}
                      >
                        Record payment
                        <span aria-hidden className="font-normal opacity-70">
                          ·
                        </span>
                        <Money
                          amount={purchase.balanceRemaining}
                          splitDecimals={false}
                        />
                      </Button>
                    </div>
                  ) : (
                    <p className="pb-2 text-center text-[13px] font-medium text-success">
                      Fully paid
                    </p>
                  )}

                </div>
              </div>
              <RecordPaymentSheet
                open={payOpen}
                purchaseId={purchase.id}
                remainingBalance={purchase.balanceRemaining}
                onClose={() => setPayOpen(false)}
                onSuccess={() => detail.reload()}
              />

              <EditPurchaseSheet
                open={editOpen}
                purchase={purchase}
                stores={stores.data ?? []}
                onClose={() => setEditOpen(false)}
                onSuccess={() => detail.reload()}
              />

              <ConfirmDialog
                open={deleteOpen}
                title="Delete this purchase?"
                description="This removes the trip, its items, and all linked payments. This cannot be undone."
                confirmLabel="Delete"
                danger
                busy={deleting}
                onClose={() => setDeleteOpen(false)}
                onConfirm={() => void handleDeletePurchase()}
              />

              <ConfirmDialog
                open={paymentToDelete !== null}
                title="Delete this payment?"
                description="The purchase paid amount and remaining balance will be recalculated."
                confirmLabel="Delete payment"
                danger
                busy={deletingPay}
                onClose={() => setPaymentToDelete(null)}
                onConfirm={() => void handleDeletePayment()}
              />
            </>
          );
        }}
      </AsyncContent>
    </Page>
  );
}
