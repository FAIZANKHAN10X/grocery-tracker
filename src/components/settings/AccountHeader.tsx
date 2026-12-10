"use client";

import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { useAuth } from "@/contexts/AuthProvider";

/**
 * Open-air identity header for Settings — avatar, name, email, provider.
 * No card chrome; presence does the work. Sign-out lives in the page's
 * Account group as a quiet danger row.
 */
export function AccountHeader() {
  const { user } = useAuth();

  if (!user) return null;

  const meta = user.user_metadata ?? {};
  const email = user.email ?? "";
  const name =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    (email ? email.split("@")[0] : "Signed in");
  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    null;

  return (
    <div className="velto-note mb-6 flex items-center gap-3.5">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Google avatar URL
        <img
          src={avatarUrl}
          alt=""
          width={48}
          height={48}
          className="size-12 rounded-full bg-brand-50 object-cover ring-1 ring-line"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span
          className="flex size-12 items-center justify-center rounded-full bg-brand-100 text-base font-semibold text-brand-800 ring-1 ring-line"
          aria-hidden
        >
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold tracking-tight text-ink">
          {name}
        </p>
        {email ? (
          <p className="mt-0.5 truncate text-xs text-ink-muted">{email}</p>
        ) : null}
      </div>

      <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-line py-1 pr-2.5 pl-2 text-xs font-medium text-ink-muted">
        <GoogleIcon className="size-3.5" />
        Google
      </span>
    </div>
  );
}
