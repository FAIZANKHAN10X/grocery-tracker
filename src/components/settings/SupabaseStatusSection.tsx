"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Database, HardDrive, KeyRound, XCircle } from "lucide-react";
import { Card } from "@/components/ui";
import { useAuth } from "@/contexts/AuthProvider";
import {
  checkSupabaseAuthHealth,
  getConfiguredProjectHost,
  supabase,
} from "@/lib/supabase";

type Probe = "idle" | "checking" | "ok" | "fail";

function StatusDot({ state }: { state: Probe }) {
  if (state === "ok") {
    return <span className="size-2 rounded-full bg-success" aria-hidden />;
  }
  if (state === "fail") {
    return <span className="size-2 rounded-full bg-danger" aria-hidden />;
  }
  return (
    <span
      className={`size-2 rounded-full bg-ink-subtle ${
        state === "checking" ? "animate-pulse" : ""
      }`}
      aria-hidden
    />
  );
}

function statusText(state: Probe, okLabel: string) {
  switch (state) {
    case "ok":
      return okLabel;
    case "fail":
      return "Unreachable";
    case "checking":
      return "Checking…";
    default:
      return "—";
  }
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

  const rows = [
    {
      key: "auth",
      icon: KeyRound,
      label: "Authentication",
      description: user?.email ?? "Google sign-in",
      state: user ? ("ok" as const) : authProbe,
      status: user ? "Active" : statusText(authProbe, "Ready"),
    },
    {
      key: "db",
      icon: Database,
      label: "Database",
      description: "Row Level Security · own-data policies",
      state: dbProbe,
      status: statusText(dbProbe, "Connected"),
    },
    {
      key: "storage",
      icon: HardDrive,
      label: "Storage",
      description: "Receipts stay out of the cloud",
      state: "idle" as const,
      status: "Not used",
    },
  ];

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Database className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium text-ink">Supabase</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {host ?? "Project not configured"}
            </p>
          </div>
        </div>

        {allClear ? (
          <span
            className="flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success"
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
            className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            Recheck
          </button>
        )}
      </div>

      <ul className="divide-y divide-line">
        {rows.map((row) => {
          const Icon = row.icon;
          const isFail = row.state === "fail";
          const isOk = row.state === "ok" || (row.key === "auth" && !!user);

          return (
            <li key={row.key} className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-ink-muted">
                <Icon className="size-4" aria-hidden />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {row.label}
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {row.description}
                </p>
              </div>

              <span
                className={`flex shrink-0 items-center gap-1.5 text-xs font-medium ${
                  isFail
                    ? "text-danger"
                    : isOk
                      ? "text-success"
                      : "text-ink-subtle"
                }`}
              >
                <StatusDot state={row.state} />
                {row.status}
                {isFail ? (
                  <XCircle className="size-3.5" aria-hidden />
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="border-t border-line bg-surface-muted px-4 py-2.5 text-xs leading-5 text-ink-subtle">
        Read-only view. This app connects through{" "}
        <code className="font-mono text-[11px] text-ink-muted">
          NEXT_PUBLIC_SUPABASE_URL
        </code>{" "}
        and{" "}
        <code className="font-mono text-[11px] text-ink-muted">
          NEXT_PUBLIC_SUPABASE_ANON_KEY
        </code>{" "}
        set at deploy time.
      </p>
    </Card>
  );
}
