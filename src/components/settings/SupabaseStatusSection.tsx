"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Database, HardDrive, Info, KeyRound } from "lucide-react";
import { SettingsRow } from "@/components/settings/SettingsRow";
import { useAuth } from "@/contexts/AuthProvider";
import {
  checkSupabaseAuthHealth,
  getConfiguredProjectHost,
  supabase,
} from "@/lib/supabase";

type Probe = "idle" | "checking" | "ok" | "fail";

function statusText(state: Probe, okLabel: string) {
  switch (state) {
    case "ok":
      return okLabel;
    case "fail":
      return "Unreachable";
    case "checking":
      return "Checking…";
    default:
      return okLabel;
  }
}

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
      {statusText(state, label)}
    </span>
  );
}

/**
 * Read-only view of the live Supabase integration.
 * Configuration itself is environment-only (`NEXT_PUBLIC_*`) — there is
 * intentionally nothing to edit here.
 */
export function SupabaseStatusSection() {
  const { user } = useAuth();
  const [authProbe, setAuthProbe] = useState<Probe>("checking");
  const [dbProbe, setDbProbe] = useState<Probe>("checking");
  const [recheckTick, setRecheckTick] = useState(0);

  // Probes are read-only; state updates land in async callbacks only.
  useEffect(() => {
    let cancelled = false;

    void checkSupabaseAuthHealth().then((result) => {
      if (!cancelled) setAuthProbe(result.ok ? "ok" : "fail");
    });

    void (async () => {
      try {
        // Head-count probe: exercises REST + RLS context without moving data.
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
  }, [recheckTick]);

  const recheck = () => {
    setAuthProbe("checking");
    setDbProbe("checking");
    setRecheckTick((t) => t + 1);
  };

  const host = getConfiguredProjectHost();
  const allClear = authProbe === "ok" && dbProbe === "ok";

  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-ink-muted">
            <Database className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Supabase</p>
            <p className="mt-0.5 truncate text-xs text-ink-muted">
              {host ?? "Project not configured"}
            </p>
          </div>
        </div>

        {allClear ? (
          <span
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success"
            role="status"
          >
            <CheckCircle2 className="size-3.5" aria-hidden />
            Online
          </span>
        ) : (
          <button
            type="button"
            onClick={recheck}
            disabled={authProbe === "checking" || dbProbe === "checking"}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            Recheck
          </button>
        )}
      </div>

      <SettingsRow
        divider
        icon={KeyRound}
        label="Authentication"
        description={user?.email ?? "Google sign-in"}
        right={
          user ? (
            <StatusPill state="ok" label="Active" />
          ) : (
            <StatusPill state={authProbe} label="Ready" />
          )
        }
      />
      <SettingsRow
        divider
        icon={Database}
        label="Database"
        description="Row Level Security · own-data policies"
        right={<StatusPill state={dbProbe} label="Connected" />}
      />
      <SettingsRow
        icon={HardDrive}
        label="Storage"
        description="Receipts stay out of the cloud"
        right={<StatusPill state="idle" label="Not used" />}
      />

      <div className="border-t border-line bg-surface-muted px-4 py-3">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Configuration
            </p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Read-only view. Connection comes from environment variables set
              at deploy time.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"].map(
                (name) => (
                  <code
                    key={name}
                    className="rounded-md border border-line bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-muted"
                  >
                    {name}
                  </code>
                ),
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
