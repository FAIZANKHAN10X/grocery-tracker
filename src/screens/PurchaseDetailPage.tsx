"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Page,
  PageHeader,
  Section,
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
import { formatCurrency, formatDate, formatShortDate } from "@/utils/format";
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
    <Page>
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
              <div className="mb-3 flex items-center justify-between gap-2">
                <Link
                  href="/purchases"
                  className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-brand-700"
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

              <PageHeader
                title={purchaseLabel(purchase)}
                subtitle={
                  purchase.storeName
                    ? `${purchase.storeName} · ${formatDate(purchase.date)}`
                    : formatDate(purchase.date)
                }
                action={<StatusBadge status={purchase.status} />}
              />

              {actionError ? (
                <p
                  className="mb-3 rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
                  role="alert"
                >
                  {actionError}
                </p>
              ) : null}

              <Section>
                <Card className="space-y-3 text-left">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <Meta label="Store" value={purchase.storeName ?? "Not set"} />
                    <Meta label="Date" value={formatDate(purchase.date)} />
                    <Meta
                      label="Total"
                      value={formatCurrency(purchase.totalAmount)}
                    />
                    <Meta
                      label="Paid"
                      value={formatCurrency(purchase.amountPaid)}
                    />
                    <Meta
                      label="Remaining"
                      value={formatCurrency(purchase.balanceRemaining)}
                      emphasize={purchase.balanceRemaining > 0}
                    />
                    <Meta
                      label="Status"
                      value={
                        purchase.status === "paid"
                          ? "Paid"
                          : purchase.status === "partial"
                            ? "Partial"
                            : "Credit"
                      }
                    />
                  </div>
                  {purchase.notes ? (
                    <p className="border-t border-line pt-3 text-sm text-ink-muted">
                      <span className="font-medium text-ink">Notes: </span>
                      {purchase.notes}
                    </p>
                  ) : null}
                </Card>
              </Section>

              <Section title="Items">
                <Card padding="none" className="overflow-hidden">
                  <ul className="divide-y divide-line">
                    {purchase.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 px-3 py-3 text-left sm:px-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {qtyUnitLabel(item.quantity, item.unitPrice)}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-ink">
                          {formatCurrency(item.price)}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between border-t border-line bg-surface-muted px-3 py-2.5 text-sm sm:px-4">
                    <span className="font-medium text-ink-muted">Total</span>
                    <span className="font-semibold text-ink">
                      {formatCurrency(purchase.totalAmount)}
                    </span>
                  </div>
                </Card>
              </Section>

              <Section title="Payments">
                {payments.length === 0 ? (
                  <Card>
                    <p className="text-sm text-ink-muted">
                      No payments yet.
                      {canPay
                        ? " Record a payment to reduce what you still owe."
                        : null}
                    </p>
                  </Card>
                ) : (
                  <Card padding="none" className="overflow-hidden">
                    <ul className="divide-y divide-line">
                      {payments.map((pay) => (
                        <li
                          key={pay.id}
                          className="flex items-start justify-between gap-2 px-3 py-3 text-left sm:px-4"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink">
                              {formatCurrency(pay.amount)}
                            </p>
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {formatShortDate(pay.date)}
                              {pay.note ? ` · ${pay.note}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-subtle hover:bg-danger-soft hover:text-danger"
                            aria-label="Delete payment"
                            onClick={() => setPaymentToDelete(pay.id)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </Section>

              {canPay ? (
                <div className="sticky bottom-[var(--bottom-nav-clearance)] z-20 space-y-2 pt-1">
                  <Button
                    fullWidth
                    size="lg"
                    onClick={() => setPayOpen(true)}
                  >
                    Record payment
                  </Button>
                </div>
              ) : (
                <p className="text-center text-sm font-medium text-success">
                  Fully paid
                </p>
              )}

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

function Meta({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-ink-muted">{label}</p>
      <p
        className={
          emphasize ? "font-semibold text-warning" : "font-medium text-ink"
        }
      >
        {value}
      </p>
    </div>
  );
}
