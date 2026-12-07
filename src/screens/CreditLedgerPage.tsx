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
import { useSessionState } from "@/hooks/useSessionState";
import { CACHE_STALE_MS, cacheKey, invalidateFinancialCaches } from "@/lib/session-cache";
import {
  getLedgerOpenData,
  summarizeLedgerSelection,
  type LedgerOpenData,
} from "@/services";
import { settlePurchasesAction } from "@/app/actions/ledger";
import type { DateRangePreset } from "@/types";
import { formatCurrency, formatDate } from "@/utils/format";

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
  initialData?: LedgerOpenData;
  initialRange?: DateRangePreset;
} = {}) {
  const router = useRouter();
  const { ready } = useAuth();
  const [range, setRange] = useSessionState<DateRangePreset>(
    "view:ledger:range",
    initialRange,
  );
  const [page, setPage] = useSessionState("view:ledger:page", 0);

  // Open balances only (remaining > 0). `balances` covers the whole filtered
  // set for totals and selection; `items` is only the requested page.
  const ledger = useAsync(
    () => getLedgerOpenData({ range }, { page }),
    [range, page],
    {
      isEmpty: (data) => data.openCount === 0,
      initialData:
        page === 0 && range === initialRange ? initialData : undefined,
      cacheKey: cacheKey("ledger", range, page),
      staleMs: CACHE_STALE_MS.ledger,
      enabled: ready,
    },
  );
  const data = ledger.data;
  const balances = useMemo(() => data?.balances ?? [], [data?.balances]);
  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const openCount = data?.openCount ?? 0;
  const totalOwing = data?.totalOwing ?? 0;
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [payDate, setPayDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [barError, setBarError] = useState<string | null>(null);
  const [resultNote, setResultNote] = useState<string | null>(null);

  // Selection is intersected with the current balance set so a background
  // reload can never count a trip that is no longer open.
  const pageIds = useMemo(() => items.map((item) => item.id), [items]);
  const selection = useMemo(
    () => summarizeLedgerSelection(balances, selectedIds, pageIds),
    [balances, selectedIds, pageIds],
  );
  const {
    selectedBalances,
    selectedCount,
    totalDue,
    allSelected,
    selectedOnPage,
  } = selection;

  function exitSelectionMode() {
    setSelecting(false);
    setSelectedIds(new Set());
    setBarError(null);
  }

  function selectPage() {
    setResultNote(null);
    setBarError(null);
    setSelectedIds((prev) => new Set([...prev, ...pageIds]));
  }

  function selectAll() {
    setResultNote(null);
    setBarError(null);
    setSelectedIds(new Set(balances.map((row) => row.id)));
  }

  async function handleConfirmClear() {
    if (clearing) return;
    setClearing(true);
    const ids = selectedBalances.map((row) => row.id);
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
    // A successful settlement changes every financial screen; drop the
    // session cache and refresh this page from Supabase.
    invalidateFinancialCaches();
    setPage(0);
    ledger.reload();
  }

  return (
    <Page>
      <PageHeader
        title="Credit ledger"
        subtitle="Trips you still owe money on"
        action={
          openCount > 0 ? (
            selecting ? null : (
              <button
                type="button"
                onClick={() => {
                  setResultNote(null);
                  setSelecting(true);
                }}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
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
          setPage(0);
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

      {openCount > 0 && selecting ? (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1 px-1">
          <span className="text-xs font-medium text-ink-muted">
            {selectedCount} of {openCount} selected · {selectedOnPage} on this
            page
          </span>
          <div className="flex flex-wrap justify-end gap-1">
            {allSelected ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedIds(new Set())}
              >
                Clear selection
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={
                    pageIds.length === 0 || selectedOnPage === pageIds.length
                  }
                  onClick={selectPage}
                >
                  Select this page
                </Button>
                <Button size="sm" variant="ghost" onClick={selectAll}>
                  Select all {openCount} open
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" onClick={exitSelectionMode}>
              Done
            </Button>
          </div>
        </div>
      ) : null}

      {openCount > 0 && !selecting ? (
        <p className="mb-3 rounded-[var(--radius-md)] border border-warning/20 bg-warning-soft/70 px-3 py-2 text-sm text-ink">
          Still owing{" "}
          <span className="font-semibold text-warning">
            {formatCurrency(totalOwing)}
          </span>
        </p>
      ) : null}

      <Section className={selecting ? "pb-28" : undefined}>
        <AsyncContent
          state={ledger}
          loadingLabel="Loading ledger…"
          loadingFallback={<LedgerDataSkeleton />}
          emptyTitle="You're all clear"
          emptyDescription="No open credit right now. Paid trips leave this list automatically."
          emptyActionLabel="View purchases"
          onEmptyAction={() => router.push("/purchases")}
        >
          {(ledgerData) => (
            <>
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {ledgerData.items.map((item) => (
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
              {ledgerData.openCount > 0 ? (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-muted">
                    {ledgerData.items.length === 0
                      ? 0
                      : ledgerData.page * ledgerData.pageSize + 1}
                    –
                    {Math.min(
                      ledgerData.page * ledgerData.pageSize +
                        ledgerData.items.length,
                      ledgerData.openCount,
                    )}{" "}
                    of {ledgerData.openCount} · Page {ledgerData.page + 1} of{" "}
                    {Math.max(
                      1,
                      Math.ceil(
                        ledgerData.openCount / ledgerData.pageSize,
                      ),
                    )}{" "}
                    · {ledgerData.pageSize}/page
                  </span>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={ledgerData.page === 0}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!ledgerData.hasMore}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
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
        } dated ${payDate ? formatDate(payDate) : "today"}. ${
          selectedCount > selectedOnPage
            ? `${selectedCount - selectedOnPage} selected ${
                selectedCount - selectedOnPage === 1 ? "trip is" : "trips are"
              } not on this page. `
            : ""
        }One payment per trip. Balances are re-checked when recorded; already-paid trips are skipped.`}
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
