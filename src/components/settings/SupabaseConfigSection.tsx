"use client";

import { useMemo, useState } from "react";
import { Button, Card, Input } from "@/components/ui";
import {
  clearSupabaseConfig,
  getEnvSupabaseConfig,
  getSavedSupabaseConfig,
  hasSavedSupabaseConfig,
  reinitSupabaseClient,
  saveSupabaseConfig,
  testSupabaseConnection,
  validateSupabaseConfig,
} from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthProvider";

type TestStatus =
  | { kind: "idle" }
  | { kind: "testing" }
  | { kind: "success" }
  | { kind: "error"; message: string };

type SaveStatus =
  | { kind: "idle" }
  | { kind: "saved" }
  | { kind: "reset" }
  | { kind: "error"; message: string };

function initialFormValues(): { url: string; anonKey: string } {
  const saved = getSavedSupabaseConfig();
  if (saved) return { url: saved.url, anonKey: saved.anonKey };
  const env = getEnvSupabaseConfig();
  return { url: env.url, anonKey: env.anonKey };
}

/**
 * Settings block: switch Supabase project via local override (anon key only).
 */
export function SupabaseConfigSection() {
  const { refreshAuthBinding } = useAuth();
  const envDefaults = useMemo(() => getEnvSupabaseConfig(), []);
  const [url, setUrl] = useState(() => initialFormValues().url);
  const [anonKey, setAnonKey] = useState(() => initialFormValues().anonKey);
  const [usingCustom, setUsingCustom] = useState(() => hasSavedSupabaseConfig());
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<TestStatus>({ kind: "idle" });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: "idle" });
  const [busy, setBusy] = useState(false);

  function clearMessages() {
    setFieldError(null);
    setTestStatus({ kind: "idle" });
    setSaveStatus({ kind: "idle" });
  }

  async function handleTest() {
    clearMessages();
    const validated = validateSupabaseConfig(url, anonKey);
    if (!validated.ok) {
      setFieldError(validated.error);
      return;
    }

    setBusy(true);
    setTestStatus({ kind: "testing" });
    const result = await testSupabaseConnection(
      validated.config.url,
      validated.config.anonKey,
    );
    setBusy(false);

    if (result.ok) {
      setTestStatus({ kind: "success" });
    } else {
      setTestStatus({ kind: "error", message: result.error });
    }
  }

  function handleSave() {
    clearMessages();
    const validated = validateSupabaseConfig(url, anonKey);
    if (!validated.ok) {
      setFieldError(validated.error);
      return;
    }

    saveSupabaseConfig(validated.config);
    reinitSupabaseClient();
    refreshAuthBinding();
    setUsingCustom(true);
    setUrl(validated.config.url);
    setAnonKey(validated.config.anonKey);
    setSaveStatus({ kind: "saved" });
  }

  function handleReset() {
    clearMessages();
    clearSupabaseConfig();
    reinitSupabaseClient();
    refreshAuthBinding();
    const env = getEnvSupabaseConfig();
    setUrl(env.url);
    setAnonKey(env.anonKey);
    setUsingCustom(false);
    setSaveStatus({ kind: "reset" });
  }

  return (
    <Card className="space-y-4 text-left">
      <div>
        <p className="text-sm font-medium text-ink">Supabase project</p>
        <p className="mt-1 text-xs text-ink-muted">
          Point this app at a Supabase project without rebuilding. Use only the
          public <strong className="font-medium text-ink">anon</strong> key —
          never the service_role key.
        </p>
        <p className="mt-2 text-xs text-ink-muted">
          Active source:{" "}
          <span className="font-medium text-ink">
            {usingCustom ? "Saved configuration" : "Environment defaults"}
          </span>
          {!usingCustom && envDefaults.url ? (
            <span className="text-ink-subtle">
              {" "}
              ({summarizeUrl(envDefaults.url)})
            </span>
          ) : null}
        </p>
      </div>

      <Input
        label="Supabase URL"
        name="supabaseUrl"
        type="url"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder="https://xxxx.supabase.co"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          clearMessages();
        }}
        error={fieldError && !url.trim() ? fieldError : undefined}
      />

      <Input
        label="Anon key"
        name="supabaseAnonKey"
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder="Public anon key"
        value={anonKey}
        onChange={(e) => {
          setAnonKey(e.target.value);
          clearMessages();
        }}
        hint="Stored only in this browser’s local storage."
        error={
          fieldError && url.trim() && !anonKey.trim() ? fieldError : undefined
        }
      />

      {fieldError && url.trim() && anonKey.trim() ? (
        <p
          className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {fieldError}
        </p>
      ) : null}

      {testStatus.kind === "success" ? (
        <p
          className="rounded-[var(--radius-md)] bg-success-soft px-3 py-2 text-sm text-success"
          role="status"
        >
          ✓ Connection successful
        </p>
      ) : null}

      {testStatus.kind === "error" ? (
        <p
          className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
          role="alert"
        >
          ✗ Connection failed
          {testStatus.message ? `: ${testStatus.message}` : ""}
        </p>
      ) : null}

      {testStatus.kind === "testing" ? (
        <p className="text-sm text-ink-muted" role="status">
          Testing connection…
        </p>
      ) : null}

      {saveStatus.kind === "saved" ? (
        <p
          className="rounded-[var(--radius-md)] bg-success-soft px-3 py-2 text-sm text-success"
          role="status"
        >
          Configuration saved and client updated. A page refresh is recommended
          so every screen reloads data from the new project.
        </p>
      ) : null}

      {saveStatus.kind === "reset" ? (
        <p
          className="rounded-[var(--radius-md)] bg-success-soft px-3 py-2 text-sm text-success"
          role="status"
        >
          Saved configuration cleared. Using environment defaults again. A page
          refresh is recommended.
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => void handleTest()}
        >
          {testStatus.kind === "testing" ? "Testing…" : "Test Connection"}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={handleSave}
        >
          Save Configuration
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={busy || !usingCustom}
          onClick={handleReset}
        >
          Reset to Environment Defaults
        </Button>
      </div>
    </Card>
  );
}

function summarizeUrl(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
