"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { BOTTOM_NAV_STICKY_OFFSET } from "@/components/layout/BottomNav";
import {
  Button,
  Money,
  Page,
  ScreenHeader,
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
    <Page className="velto-page">
      <ScreenHeader
        title="Credit ledger"
        subtitle="Trips you still owe money on"
        signature={
          data && openCount > 0
            ? {
                label: "Still owing",
                value: <Money amount={totalOwing} />,
              }
            : undefined
        }
      />

      <div className="velto-split">
        <div>
          <SegmentedControl
            ariaLabel="Date range"
            className="mb-5"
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
              className="mb-4 rounded-[var(--radius-md)] bg-success-soft px-3 py-2.5 text-sm font-medium text-success"
              role="status"
            >
              {resultNote}
            </p>
          ) : null}

          {openCount > 0 ? (
            <section className="mb-5">
              <div className="mb-2 flex min-h-6 items-center justify-between gap-2 px-1">
                <h2 className="velto-section-title">
                  Outstanding
                </h2>
                {!selecting ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="-my-2 min-h-11"
                    onClick={() => {
                      setResultNote(null);
                      setSelecting(true);
                    }}
                  >
                    Select
                  </Button>
                ) : null}
              </div>

              {selecting ? (
                <div className="velto-note animate-selection">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-ink-muted">
                        {selectedCount} of {openCount} selected · {selectedOnPage}{" "}
                        on this page
                      </p>
                      <Money
                        amount={totalDue}
                        className="mt-1 block text-[2rem] text-ink"
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11 shrink-0"
                      onClick={exitSelectionMode}
                    >
                      Done
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {allSelected ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="min-h-11"
                        onClick={() => setSelectedIds(new Set())}
                      >
                        Clear selection
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="min-h-11"
                          disabled={
                            pageIds.length === 0 ||
                            selectedOnPage === pageIds.length
                          }
                          onClick={selectPage}
                        >
                          Select page
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="min-h-11"
                          onClick={selectAll}
                        >
                          Select all {openCount}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="velto-forest">
                  <p className="velto-minor text-[13px] font-medium">
                  {range === "all" ? "All time" : range === "week" ? "This week" : "This month"}
                </p>
                  <Money
                    amount={totalOwing}
                    className="velto-display mt-2"
                  />
                  <p className="velto-minor mt-2 text-[13px]">
                    Across {openCount} open {openCount === 1 ? "trip" : "trips"}
                  </p>
                </div>
              )}
            </section>
          ) : null}

        </div>
        <div className={selecting ? "pb-24" : undefined}>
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
              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                <h2 className="velto-section-title">
                  Open trips
                </h2>
                <span className="text-[12px] font-medium text-ink-muted">
                  {ledgerData.openCount}{" "}
                  {ledgerData.openCount === 1 ? "trip" : "trips"}
                </span>
              </div>

              <div>
                <ul className="velto-ledger-list">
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
              </div>

              {ledgerData.openCount > 0 ? (
                <div className="mt-4 flex items-center justify-between gap-3 px-1">
                  <span className="text-[12px] leading-snug text-ink-muted">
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
                      Math.ceil(ledgerData.openCount / ledgerData.pageSize),
                    )}
                  </span>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="min-h-11"
                      disabled={ledgerData.page === 0}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                    >
                      Prev
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="min-h-11"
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
        </div>

      </div>
      {selecting ? (
        <div
          className={`animate-rise fixed ${BOTTOM_NAV_STICKY_OFFSET} inset-x-0 z-40 px-3 pt-2`}
        >
          <div className="mx-auto max-w-lg rounded-[var(--radius-xl)] bg-surface p-2 shadow-[var(--shadow-nav)]">
            <div className="flex items-center gap-2">
              <label htmlFor="ledger-pay-date" className="sr-only">
                Payment date
              </label>
              <input
                id="ledger-pay-date"
                type="date"
                aria-label="Payment date"
                value={payDate}
                onChange={(e) => {
                  setPayDate(e.target.value);
                  setBarError(null);
                }}
                className="h-11 min-w-0 flex-1 rounded-[var(--radius-md)] bg-surface-sunken px-3 text-sm text-ink focus:outline-2 focus:-outline-offset-2 focus:outline-brand-600"
              />
              <Button
                size="sm"
                className="velto-cta h-auto min-h-11 max-w-[60%] shrink-0 whitespace-normal py-2 [overflow-wrap:anywhere]"
                disabled={selectedCount === 0 || !payDate || clearing}
                onClick={() => {
                  setBarError(null);
                  setConfirmOpen(true);
                }}
              >
                {clearing ? "Clearing…" : `Pay ${formatCurrency(totalDue)}`}
              </Button>
            </div>
            {barError ? (
              <p
                role="alert"
                className="mt-1.5 px-1 text-xs font-medium text-danger"
              >
                {barError}
              </p>
            ) : null}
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
