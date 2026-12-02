import type { Route } from "next";

/**
 * An app route that may be built from runtime data.
 *
 * Next's typed routes resolve dynamic segments through a generic type
 * parameter, so a `string` is not assignable to `Route`. Purchase links are
 * built as `/purchases/${id}`, so that one dynamic route is declared
 * explicitly here instead of casting at each call site.
 */
export type AppHref = Route | `/purchases/${string}`;
