import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentType } from "react";
import { AsyncContent } from "@/components/feedback/AsyncContent";
import type { AsyncState } from "@/hooks/useAsync";
import AppLoading from "@/app/(app)/(home)/loading";
import LedgerLoading from "@/app/(app)/ledger/loading";
import PaymentsLoading from "@/app/(app)/payments/loading";
import PurchaseDetailLoading from "@/app/(app)/purchases/[purchaseId]/loading";
import PurchasesLoading from "@/app/(app)/purchases/loading";
import AddPurchaseLoading from "@/app/(app)/purchases/new/loading";
import ReportsLoading from "@/app/(app)/reports/loading";
import SettingsLoading from "@/app/(app)/settings/loading";
import StoresLoading from "@/app/(app)/stores/loading";
import {
  AddPurchaseSkeleton,
  HomeSkeleton,
  LedgerSkeleton,
  PaymentsSkeleton,
  PurchaseDetailSkeleton,
  PurchasesSkeleton,
  ReportsSkeleton,
  SettingsSkeleton,
  StoresSkeleton,
} from "./PageSkeletons";

const pageSkeletons: Array<[string, ComponentType]> = [
  ["home", HomeSkeleton],
  ["purchases", PurchasesSkeleton],
  ["add purchase", AddPurchaseSkeleton],
  ["ledger", LedgerSkeleton],
  ["payments", PaymentsSkeleton],
  ["stores", StoresSkeleton],
  ["reports", ReportsSkeleton],
  ["purchase detail", PurchaseDetailSkeleton],
  ["settings", SettingsSkeleton],
];

const routeLoaders: Array<[string, ComponentType]> = [
  ["home", AppLoading],
  ["purchases", PurchasesLoading],
  ["add purchase", AddPurchaseLoading],
  ["purchase detail", PurchaseDetailLoading],
  ["ledger", LedgerLoading],
  ["payments", PaymentsLoading],
  ["stores", StoresLoading],
  ["reports", ReportsLoading],
  ["settings", SettingsLoading],
];

describe("page-specific skeletons", () => {
  it.each(pageSkeletons)("%s renders structural placeholders", (_name, Skeleton) => {
    const html = renderToStaticMarkup(<Skeleton />);

    expect(html).toContain("motion-safe:animate-pulse");
    expect(html).not.toContain("Checking session");
  });

  it.each(routeLoaders)("%s loading module renders", (_name, Loading) => {
    const html = renderToStaticMarkup(<Loading />);

    expect(html).toContain("motion-safe:animate-pulse");
  });
});

const loadingState: AsyncState<unknown> = {
  status: "loading",
  data: null,
  error: null,
  isLoading: true,
  isRefreshing: false,
  isEmpty: false,
  reload: () => {},
};

describe("AsyncContent loading boundaries", () => {
  it("uses a page-specific fallback instead of the generic spinner", () => {
    const html = renderToStaticMarkup(
      <AsyncContent
        state={loadingState}
        loadingFallback={<div>page-skeleton</div>}
      >
        {() => <div>data</div>}
      </AsyncContent>,
    );

    expect(html).toContain("page-skeleton");
    // The fallback is announced without rendering the generic spinner.
    expect(html).toContain('role="status"');
    expect(html).not.toContain("data-perf-loading");
  });

  it("keeps the shared spinner when no fallback is supplied", () => {
    const html = renderToStaticMarkup(
      <AsyncContent state={loadingState}>
        {() => <div>data</div>}
      </AsyncContent>,
    );

    expect(html).toContain("Loading…");
  });

  it("preserves the error state", () => {
    const html = renderToStaticMarkup(
      <AsyncContent
        state={{ ...loadingState, status: "error", isLoading: false, error: "boom" }}
      >
        {() => <div>data</div>}
      </AsyncContent>,
    );

    expect(html).toContain("Something went wrong");
    expect(html).toContain("boom");
  });

  it("preserves the empty state", () => {
    const state: AsyncState<unknown[]> = {
      ...loadingState,
      status: "success",
      isLoading: false,
      isEmpty: true,
      data: [],
    };
    const html = renderToStaticMarkup(
      <AsyncContent state={state} emptyTitle="Nothing here">
        {() => <div>data</div>}
      </AsyncContent>,
    );

    expect(html).toContain("Nothing here");
  });

  it("keeps valid content visible during a background refresh", () => {
    const state: AsyncState<string[]> = {
      ...loadingState,
      status: "loading",
      isLoading: false,
      isRefreshing: true,
      data: ["trip"],
    };
    const html = renderToStaticMarkup(
      <AsyncContent state={state}>
        {(data) => <div>data:{data.join(",")}</div>}
      </AsyncContent>,
    );

    expect(html).toContain("data:trip");
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("Loading…");
  });
});
