"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@/components/ui";
import { useAuth } from "@/contexts/AuthProvider";

export function AccountSection() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const meta = user.user_metadata ?? {};
  const name =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "Signed in";
  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    null;
  const email = user.email ?? "";

  async function handleSignOut() {
    setBusy(true);
    await signOut();
    router.replace("/login");
  }

  return (
    <Card className="space-y-4 text-left">
      <div className="flex items-center gap-3">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Google avatar URL
          <img
            src={avatarUrl}
            alt=""
            width={44}
            height={44}
            className="size-11 rounded-full bg-brand-50 object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            className="flex size-11 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800"
            aria-hidden
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{name}</p>
          {email ? (
            <p className="truncate text-xs text-ink-muted">{email}</p>
          ) : null}
        </div>
      </div>

      <Button
        type="button"
        variant="secondary"
        fullWidth
        disabled={busy}
        onClick={() => void handleSignOut()}
      >
        {busy ? "Signing out…" : "Sign Out"}
      </Button>
    </Card>
  );
}
