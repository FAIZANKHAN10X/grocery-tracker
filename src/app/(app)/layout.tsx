import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { ClaimUnownedDataDialog } from "@/components/auth/ClaimUnownedDataDialog";
import { AppLayout } from "@/layouts/AppLayout";

/**
 * Authenticated app shell — all routes under (app) require a session.
 */
export default function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <RequireAuth>
      <AppLayout>
        {children}
        <ClaimUnownedDataDialog />
      </AppLayout>
    </RequireAuth>
  );
}
