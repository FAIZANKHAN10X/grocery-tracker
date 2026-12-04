import type { ReactNode } from "react";
import { SessionBoundary } from "@/components/auth/SessionBoundary";
import { ClaimUnownedDataDialog } from "@/components/auth/ClaimUnownedDataDialog";
import { AuthProvider } from "@/contexts/AuthProvider";
import { AppLayout } from "@/layouts/AppLayout";
import { requireAllowedUser } from "@/lib/supabase/server-auth";

/**
 * Authenticated app shell — every route under (app) requires a session.
 *
 * The server checks the allowlist before rendering. The layout check is not
 * a substitute for the per-page checks: layouts persist across client
 * navigation and are not re-executed for each page.
 */
export default async function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = await requireAllowedUser();

  return (
    <AuthProvider initialUser={{ id: user.id, email: user.email ?? null }}>
      <SessionBoundary>
        <AppLayout>
          {children}
          <ClaimUnownedDataDialog />
        </AppLayout>
      </SessionBoundary>
    </AuthProvider>
  );
}
