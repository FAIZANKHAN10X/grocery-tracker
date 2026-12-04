"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { BOTTOM_NAV_STICKY_OFFSET } from "@/components/layout/BottomNav";
import {
  Button,
  Card,
  Page,
  PageHeader,
  Section,
  SegmentedControl,
} from "@/components/ui";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { LedgerDataSkeleton } from "@/components/skeletons";
import { PurchaseListItem } from "@/components/lists/PurchaseListItem";
import { DATE_RANGE_OPTIONS } from "@/constants/filters";
import { useAuth } from "@/contexts/AuthProvider";
import { useAsync } from "@/hooks/useAsync";
import { getPurchases } from "@/services";
import { settlePurchasesAction } from "@/app/actions/ledger";
import type { DateRangePreset, PurchaseWithStore } from "@/types";
import { formatCurrency, formatDate } from "@/utils/format";
import { roundMoney } from "@/utils/money";

function toggleId(ids: Set<string>, id: string): Set<string> {
  const next = new Set(ids);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

export function CreditLedgerPage({
  initialData,
  initialRange = "all",
}: {
  initialData?: PurchaseWithStore[];
  initialRange?: DateRangePreset;
} = {}) {
  const router = useRouter();
  const { ready } = useAuth();
  const [range, setRange] = useState<DateRangePreset>(initialRange);

  // Only open balances (remaining > 0). Paid trips drop off automatically.
  const purchases = useAsync(
    () => getPurchases({ range, openOnly: true }),
    [range],
    {
      isEmpty: (data) => data.length === 0,
      initialData: range === initialRange ? initialData : undefined,
      enabled: ready,
    },
  );
  const rows: PurchaseWithStore[] = useMemo(
    () => purchases.data ?? [],
    [purchases.data],
  );

  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [payDate, setPayDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [barError, setBarError] = useState<string | null>(null);
  const [resultNote, setResultNote] = useState<string | null>(null);

  const selectedCount = selectedIds.size;
  const totalDue = useMemo(
    () =>
      roundMoney(
        rows
          .filter((r) => selectedIds.has(r.id))
          .reduce((sum, r) => sum + r.balanceRemaining, 0),
      ),
    [rows, selectedIds],
  );
  const allSelected = rows.length > 0 && selectedCount === rows.length;

  function exitSelectionMode() {
    setSelecting(false);
    setSelectedIds(new Set());
    setBarError(null);
  }

  async function handleConfirmClear() {
    if (clearing) return;
    setClearing(true);
    const ids = rows
      .filter((r) => selectedIds.has(r.id))
      .map((r) => r.id);
    const result = await settlePurchasesAction(ids, payDate);
    setClearing(false);

    if (!result.ok) {
      setConfirmOpen(false);
      setBarError(result.error);
      return;
    }

    setConfirmOpen(false);
    const skippedSuffix =
      result.data.skipped > 0 ? ` · ${result.data.skipped} skipped` : "";
    setResultNote(
      `Cleared ${result.data.cleared} ${result.data.cleared === 1 ? "trip" : "trips"} · ${formatCurrency(result.data.total)}${skippedSuffix}`,
    );
    exitSelectionMode();
    purchases.reload();
  }

  const totalOwing = rows.reduce((sum, p) => sum + p.balanceRemaining, 0);

  return (
    <Page>
      <PageHeader
        title="Credit ledger"
        subtitle="Trips you still owe money on"
        action={
          rows.length > 0 ? (
            selecting ? null : (
              <button
                type="button"
                onClick={() => {
                  setResultNote(null);
                  setSelecting(true);
                }}
                className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
              >
                Select
              </button>
            )
          ) : null
        }
      />

      <SegmentedControl
        ariaLabel="Date range"
        className="mb-3"
        options={DATE_RANGE_OPTIONS}
        value={range}
        onChange={(next) => {
          setRange(next);
          if (selecting) exitSelectionMode();
        }}
      />

      {resultNote ? (
        <p
          className="mb-3 rounded-[var(--radius-md)] bg-success-soft px-3 py-2 text-sm font-medium text-success"
          role="status"
        >
          {resultNote}
        </p>
      ) : null}

      {rows.length > 0 && selecting ? (
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-medium text-ink-muted">
            {selectedCount} of {rows.length} selected
          </span>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setSelectedIds(
                  allSelected ? new Set() : new Set(rows.map((r) => r.id)),
                )
              }
            >
              {allSelected ? "Unselect all" : "Select all"}
            </Button>
            <Button size="sm" variant="ghost" onClick={exitSelectionMode}>
              Done
            </Button>
          </div>
        </div>
      ) : null}

      {rows.length > 0 && !selecting ? (
        <p className="mb-3 rounded-[var(--radius-md)] border border-warning/20 bg-warning-soft/70 px-3 py-2 text-sm text-ink">
          Still owing{" "}
          <span className="font-semibold text-warning">
            {formatCurrency(totalOwing)}
          </span>
        </p>
      ) : null}

      <Section className={selecting ? "pb-28" : undefined}>
        <AsyncContent
          state={purchases}
          loadingLabel="Loading ledger…"
          loadingFallback={<LedgerDataSkeleton />}
          emptyTitle="You're all clear"
          emptyDescription="No open credit right now. Paid trips leave this list automatically."
          emptyActionLabel="View purchases"
          onEmptyAction={() => router.push("/purchases")}
        >
          {(items) => (
            <Card padding="none" className="overflow-hidden">
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <PurchaseListItem
                    key={item.id}
                    purchase={item}
                    variant="ledger"
                    to={selecting ? undefined : `/purchases/${item.id}`}
                    selectable={selecting}
                    selected={selectedIds.has(item.id)}
                    onToggleSelect={() => {
                      setResultNote(null);
                      setBarError(null);
                      setSelectedIds((prev) => toggleId(prev, item.id));
                    }}
                  />
                ))}
              </ul>
            </Card>
          )}
        </AsyncContent>
      </Section>

      {selecting ? (
        <div
          className={`fixed ${BOTTOM_NAV_STICKY_OFFSET} inset-x-0 z-40 px-3 pt-2`}
        >
          <div className="mx-auto flex max-w-lg items-center gap-2 rounded-[var(--radius-xl)] border border-line bg-surface p-2.5 shadow-[var(--shadow-card)]">
            {barError ? (
              <p
                role="alert"
                className="min-w-0 flex-1 truncate px-1 text-xs font-medium text-danger"
              >
                {barError}
              </p>
            ) : (
              <input
                type="date"
                aria-label="Payment date"
                value={payDate}
                onChange={(e) => {
                  setPayDate(e.target.value);
                  setBarError(null);
                }}
                className="h-10 min-w-0 flex-1 rounded-[var(--radius-md)] border border-line bg-surface-muted px-2.5 text-sm text-ink"
              />
            )}
            <Button
              size="sm"
              disabled={selectedCount === 0 || !payDate || clearing}
              onClick={() => {
                setBarError(null);
                setConfirmOpen(true);
              }}
            >
              {clearing ? "Clearing…" : `Pay ${formatCurrency(totalDue)}`}
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title={`Clear ${selectedCount} ${selectedCount === 1 ? "trip" : "trips"}?`}
        description={`Record ${formatCurrency(totalDue)} across ${selectedCount} ${
          selectedCount === 1 ? "trip" : "trips"
        } dated ${payDate ? formatDate(payDate) : "today"}. One payment per trip.`}
        confirmLabel="Record payments"
        busy={clearing}
        onConfirm={() => void handleConfirmClear()}
        onClose={() => {
          if (!clearing) setConfirmOpen(false);
        }}
      />
    </Page>
  );
}
