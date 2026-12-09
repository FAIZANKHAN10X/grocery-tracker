/**
 * Tiny external store for the installed-app update prompt.
 *
 * Kept outside React so the registrar (root layout) and the banner (app
 * layout) can share one state without a provider, polling or an event bus.
 */

export type UpdateStatus = "idle" | "ready" | "applying";

export type UpdateSnapshot = {
  status: UpdateStatus;
};

/** Survivor flag used to reload exactly once after the new worker activates. */
export const UPDATE_RELOAD_FLAG = "grocery-tracker.pwa.reload";

const INITIAL: UpdateSnapshot = { status: "idle" };

let snapshot: UpdateSnapshot = INITIAL;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function getUpdateSnapshot(): UpdateSnapshot {
  return snapshot;
}

export function subscribeUpdateState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A new worker is installed and waiting; offer it to the user. */
export function markUpdateReady(): void {
  if (snapshot.status !== "idle") return;
  snapshot = { status: "ready" };
  emit();
}

/** The user accepted the update; the page is about to reload. */
export function markUpdateApplying(): void {
  if (snapshot.status === "applying") return;
  snapshot = { status: "applying" };
  emit();
}

/** Test/cleanup hook. Never called during normal app life. */
export function resetUpdateState(): void {
  snapshot = INITIAL;
  emit();
}
