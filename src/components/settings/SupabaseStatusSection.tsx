"use client";

import { useEffect, useState } from "react";
import { Database, HardDrive, ShieldCheck } from "lucide-react";
import { SettingsRow } from "@/components/settings/SettingsRow";
import { SupabaseIcon } from "@/components/icons/SupabaseIcon";
import { useAuth } from "@/contexts/AuthProvider";
import {
  checkSupabaseAuthHealth,
  supabase,
} from "@/lib/supabase";

type Probe = "idle" | "checking" | "ok" | "fail";

function StatusPill({
  state,
  label,
}: {
  state: Probe;
  label: string;
}) {
  const isFail = state === "fail";
  const isOk = state === "ok";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide ${
        isFail
          ? "bg-danger-soft text-danger"
          : isOk
            ? "bg-success-soft text-success"
            : "bg-surface-sunken text-ink-muted"
      }`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full bg-current opacity-70 ${
          state === "checking" ? "animate-pulse" : ""
        }`}
      />
      {label}
    </span>
  );
}

/**
 * Minimal integration status — Supabase + Auth + Database + Storage
 * Shows only name + status pill. No tokens, URLs, or config details.
 */
export function SupabaseStatusSection() {
  const { ready } = useAuth();
  const [authProbe, setAuthProbe] = useState<Probe>("checking");
  const [dbProbe, setDbProbe] = useState<Probe>("checking");
  const [recheckTick, setRecheckTick] = useState(0);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    void checkSupabaseAuthHealth().then((result) => {
      if (!cancelled) setAuthProbe(result.ok ? "ok" : "fail");
    });

    void (async () => {
      try {
        const { error } = await supabase
          .from("stores")
          .select("id", { count: "exact", head: true });
        if (!cancelled) setDbProbe(error ? "fail" : "ok");
      } catch {
        if (!cancelled) setDbProbe("fail");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, recheckTick]);

  const recheck = () => {
    setAuthProbe("checking");
    setDbProbe("checking");
    setRecheckTick((t) => t + 1);
  };

  const allClear = authProbe === "ok" && dbProbe === "ok";

  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] bg-surface">
      <div className="velto-integration-head flex items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-brand-700">
            <SupabaseIcon className="size-4" />
          </span>
          <p className="text-sm font-medium text-ink">Supabase</p>
        </div>
        {allClear ? (
          <StatusPill state="ok" label="Connected" />
        ) : (
          <button
            type="button"
            onClick={recheck}
            disabled={authProbe === "checking" || dbProbe === "checking"}
            className="tap inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-3 text-xs font-medium text-ink-muted hover:bg-surface-muted disabled:opacity-50"
          >
            Recheck
          </button>
        )}
      </div>

      <SettingsRow
        divider
        icon={ShieldCheck}
        label="Authentication"
        right={<StatusPill state={authProbe === "ok" ? "ok" : authProbe} label={authProbe === "ok" ? "Connected" : authProbe === "fail" ? "Unreachable" : "Checking…"} />}
      />
      <SettingsRow
        divider
        icon={Database}
        label="Database"
        right={<StatusPill state={dbProbe} label={dbProbe === "ok" ? "Connected" : dbProbe === "fail" ? "Unreachable" : "Checking…"} />}
      />
      <SettingsRow
        icon={HardDrive}
        label="Storage"
        description="Receipts stay out of the cloud"
        right={<StatusPill state="idle" label="Not used" />}
      />
    </div>
  );
}
