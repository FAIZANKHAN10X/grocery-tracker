import type { ReactNode } from "react";
import type { AsyncState } from "@/hooks/useAsync";
import { EmptyState } from "@/components/layout/EmptyState";
import { ErrorState } from "@/components/layout/ErrorState";
import { LoadingState } from "@/components/layout/LoadingState";

/**
 * Shared loading / error / empty boundary for service-backed screens.
 * Keeps pages free of repeated status boilerplate.
 * `children` always receives non-null data.
 */
export function AsyncContent<T>({
  state,
  loadingLabel = "Loading…",
  loadingFallback,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  children,
}: {
  state: AsyncState<T>;
  loadingLabel?: string;
  /** Page-specific skeleton. Falls back to the shared spinner. */
  loadingFallback?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  children: (data: NonNullable<T>) => ReactNode;
}) {
  if (state.isLoading) {
    if (!loadingFallback) return <LoadingState label={loadingLabel} />;
    return (
      <div role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">{loadingLabel}</span>
        {loadingFallback}
      </div>
    );
  }

  if (state.error && state.data == null) {
    return <ErrorState message={state.error} onRetry={state.reload} />;
  }

  if (state.isEmpty || state.data == null) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <div
      className={
        state.isRefreshing
          ? "opacity-70 transition-opacity duration-[var(--duration-base)] ease-[var(--ease-standard)] motion-reduce:transition-none"
          : undefined
      }
      aria-busy={state.isRefreshing || undefined}
    >
      {state.error ? (
        <div className="mb-3">
          <ErrorState message={state.error} onRetry={state.reload} />
        </div>
      ) : null}
      {children(state.data as NonNullable<T>)}
    </div>
  );
}
