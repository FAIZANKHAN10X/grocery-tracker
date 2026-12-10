"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/utils/cn";

/**
 * Shared modal shell for bottom sheets and dialogs.
 *
 * Why a portal: screens animate a transform on their page wrapper for the
 * entrance. A transformed ancestor becomes the containing block for
 * `position: fixed`, which used to pin these overlays to the page column
 * instead of the viewport. Portalling to `body` keeps them viewport-fixed.
 *
 * It also owns the accessibility behaviour every overlay needs:
 * - Escape and backdrop dismissal (switchable while a mutation is in flight)
 * - focus moved into the panel and restored to the trigger on close
 * - Tab / Shift+Tab cycling inside the panel
 * - background scroll lock, reference-counted for nested overlays
 *
 * Motion: the backdrop fades in and the caller supplies the panel entrance.
 * Dismissal is immediate on purpose — every sheet returns null when closed,
 * so deferring unmount to play an exit animation would keep form state,
 * focus restoration and the scroll lock alive past the close signal.
 */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

let scrollLocks = 0;
let previousBodyOverflow = "";

function lockBodyScroll(): void {
  if (typeof document === "undefined") return;
  if (scrollLocks === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  scrollLocks += 1;
}

function unlockBodyScroll(): void {
  if (typeof document === "undefined") return;
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) {
    document.body.style.overflow = previousBodyOverflow;
  }
}

function focusableElements(panel: HTMLElement | null): HTMLElement[] {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) =>
      element.getAttribute("aria-hidden") !== "true" &&
      !element.hasAttribute("disabled"),
  );
}

export function Overlay({
  open,
  onClose,
  dismissible = true,
  busy = false,
  role = "dialog",
  labelledBy,
  describedBy,
  backdropLabel = "Close",
  rootClassName,
  panelClassName,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Escape and backdrop close while true (false during a mutation). */
  dismissible?: boolean;
  /** Announced to assistive tech and used to defer app updates. */
  busy?: boolean;
  role?: "dialog" | "alertdialog";
  labelledBy?: string;
  describedBy?: string;
  backdropLabel?: string;
  rootClassName?: string;
  panelClassName?: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Keep the latest callbacks without re-running the open effect.
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissibleRef.current = dismissible;
  });

  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    lockBodyScroll();

    const panel = panelRef.current;
    const initial = focusableElements(panel)[0];
    if (initial) initial.focus();
    else panel?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!dismissibleRef.current) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const items = focusableElements(panel);
      if (items.length === 0) {
        event.preventDefault();
        panel?.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !panel?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      unlockBodyScroll();
      // Restore focus to the control that opened the overlay.
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "velto-theme velto-overlay fixed inset-0 z-50 flex items-end justify-center",
        rootClassName,
      )}
    >
      {dismissible ? (
        <button
          type="button"
          tabIndex={-1}
          className="animate-fade absolute inset-0 bg-overlay"
          aria-label={backdropLabel}
          onClick={onClose}
        />
      ) : (
        <div aria-hidden className="animate-fade absolute inset-0 bg-overlay" />
      )}

      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-busy={busy || undefined}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={cn(
          "relative z-10 outline-none",
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
