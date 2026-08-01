"use client";

import { useRouter } from "next/navigation";
import { Page } from "@/components/ui";
import { EmptyState } from "@/components/layout/EmptyState";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Not found");
  const router = useRouter();

  return (
    <Page>
      <EmptyState
        title="Page not found"
        description="That route doesn’t exist in this app."
        actionLabel="Go home"
        onAction={() => router.push("/")}
      />
    </Page>
  );
}
