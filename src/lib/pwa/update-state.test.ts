import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getUpdateSnapshot,
  markUpdateApplying,
  markUpdateReady,
  resetUpdateState,
  subscribeUpdateState,
} from "@/lib/pwa/update-state";

describe("PWA update state", () => {
  beforeEach(() => {
    resetUpdateState();
  });

  it("starts idle", () => {
    expect(getUpdateSnapshot()).toEqual({ status: "idle" });
  });

  it("offers an update only once", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeUpdateState(listener);

    markUpdateReady();
    markUpdateReady();

    expect(getUpdateSnapshot()).toEqual({ status: "ready" });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("moves from ready to applying", () => {
    markUpdateReady();
    markUpdateApplying();
    markUpdateApplying();

    expect(getUpdateSnapshot()).toEqual({ status: "applying" });
  });

  it("can apply directly without a ready beat", () => {
    markUpdateApplying();
    expect(getUpdateSnapshot()).toEqual({ status: "applying" });
  });

  it("stops notifying after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeUpdateState(listener);
    unsubscribe();

    markUpdateReady();

    expect(listener).not.toHaveBeenCalled();
  });
});
