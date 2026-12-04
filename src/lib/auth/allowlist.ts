import {
  getAllowedUserEmails,
  getAllowedUserIds,
} from "@/lib/supabase/config";

/**
 * Private-app allowlist rule.
 *
 * Shared by the Next.js proxy and the server render tree so both enforce the
 * exact same identity check. With both env lists unset the gate is disabled
 * (local development), loudly noted in server logs.
 *
 * This function is pure: it only reads the allowlist env vars and the
 * caller-supplied user identity. It must never be given tokens or sessions.
 */
export type AllowlistUser = {
  id: string;
  email?: string | null;
};

export function isUserAllowed(user: AllowlistUser): boolean {
  const ids = getAllowedUserIds();
  const emails = getAllowedUserEmails();

  if (ids.length === 0 && emails.length === 0) {
    console.warn(
      "[auth] ALLOWED_USER_IDS / ALLOWED_USER_EMAILS unset; private-app gate is disabled.",
    );
    return true;
  }

  if (ids.includes(user.id)) return true;

  const email = user.email?.toLowerCase();
  return Boolean(email && emails.includes(email));
}
