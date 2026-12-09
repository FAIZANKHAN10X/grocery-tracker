"use client";

import { useEffect } from "react";
import {
  markUpdateReady,
  UPDATE_RELOAD_FLAG,
} from "@/lib/pwa/update-state";

const BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID || "development";

/** Update checks happen only on resume/focus/online, never on a timer. */
const UPDATE_CHECK_INTERVAL_MS = 30 * 60_000;

function flagWasSet(): boolean {
  try {
    return window.sessionStorage.getItem(UPDATE_RELOAD_FLAG) === "1";
  } catch {
    return false;
  }
}

function clearFlag(): void {
  try {
    window.sessionStorage.removeItem(UPDATE_RELOAD_FLAG);
  } catch {
    // Ignore private-mode storage failures.
  }
}

/**
 * Registers the static-asset service worker in production only.
 * Dev stays unregistered to avoid stale HMR/cache confusion.
 *
 * A new worker is never activated automatically. It waits, the banner offers
 * it, and only the user's Reload action can swap it in.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;
    let registration: ServiceWorkerRegistration | null = null;
    let lastCheck = Date.now();
    const watched = new WeakSet<ServiceWorkerRegistration>();

    function offerIfWaiting(reg: ServiceWorkerRegistration) {
      if (reg.waiting && navigator.serviceWorker.controller) {
        markUpdateReady();
      }
    }

    function watch(reg: ServiceWorkerRegistration) {
      offerIfWaiting(reg);
      if (watched.has(reg)) return;
      watched.add(reg);
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            markUpdateReady();
          }
        });
      });
    }

    async function deployedBuildId(): Promise<string | null> {
      try {
        const response = await fetch("/version", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!response.ok) return null;
        const body = (await response.json().catch(() => null)) as {
          buildId?: unknown;
        } | null;
        return typeof body?.buildId === "string" && body.buildId
          ? body.buildId
          : null;
      } catch {
        return null;
      }
    }

    async function checkForUpdate() {
      if (
        cancelled ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      ) {
        return;
      }

      const now = Date.now();
      if (now - lastCheck < UPDATE_CHECK_INTERVAL_MS) return;
      lastCheck = now;

      // A new deployment changes only the build id in the registration URL,
      // not the static worker bytes. Ask the version endpoint for the
      // deployed id and register that worker if it differs.
      const latest = await deployedBuildId();
      if (cancelled) return;
      if (latest && latest !== BUILD_ID) {
        try {
          const reg = await navigator.serviceWorker.register(
            `/sw.js?v=${encodeURIComponent(latest)}`,
            { scope: "/" },
          );
          registration = reg;
          watch(reg);
          offerIfWaiting(reg);
          return;
        } catch {
          // Fall through to the same-URL update check.
        }
      }

      try {
        await registration?.update();
      } catch {
        // Offline or a transient network failure: try again on the next resume.
      }
      if (registration) offerIfWaiting(registration);
    }

    function onControllerChange() {
      if (!flagWasSet()) return;
      clearFlag();
      window.location.reload();
    }

    function onFocusOrResume() {
      void checkForUpdate();
    }

    function onVisibilityChange() {
      void checkForUpdate();
    }

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );
    window.addEventListener("focus", onFocusOrResume);
    window.addEventListener("online", onFocusOrResume);
    window.addEventListener("pageshow", onFocusOrResume);
    document.addEventListener("visibilitychange", onVisibilityChange);

    void navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(BUILD_ID)}`, { scope: "/" })
      .then((reg) => {
        if (cancelled) return;
        registration = reg;
        watch(reg);
      })
      .catch(() => {
        // Silent: PWA is progressive enhancement.
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
      window.removeEventListener("focus", onFocusOrResume);
      window.removeEventListener("online", onFocusOrResume);
      window.removeEventListener("pageshow", onFocusOrResume);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
}
