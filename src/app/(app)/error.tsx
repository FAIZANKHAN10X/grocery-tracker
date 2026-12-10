"use client";

import { ErrorState } from "@/components/layout/ErrorState";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="velto-page mx-auto px-4 py-10">
      <ErrorState
        title="Something went wrong"
        message={error.message || "An unexpected error occurred. Try again."}
        onRetry={reset}
      />
    </div>
  );
}
