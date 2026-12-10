"use client";

import { useRouter } from "next/navigation";
import { Page, PageHeader } from "@/components/ui";
import { EmptyState } from "@/components/layout/EmptyState";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Not found");
  const router = useRouter();

  return (
    <main className="velto-theme velto-public">
      <Page className="velto-page velto-missing">
        <PageHeader title="Page not found" />
        <EmptyState
          title="That route is unavailable"
          description="That route doesn’t exist in this app."
          actionLabel="Go home"
          onAction={() => router.push("/")}
        />
      </Page>
    </main>
  );
}
