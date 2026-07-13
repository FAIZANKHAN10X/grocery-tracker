import { ShoppingBasket } from "lucide-react";

export function TopBar() {
  return (
    <div className="sticky top-0 z-30 border-b border-line/80 bg-white/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-12 max-w-lg items-center gap-2 px-3 sm:px-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
          <ShoppingBasket className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 text-left">
          <p className="truncate text-sm font-semibold tracking-tight text-ink">
            Grocery Tracker
          </p>
          <p className="truncate text-[11px] text-ink-subtle">
            Your spending · credit · payments
          </p>
        </div>
      </div>
    </div>
  );
}
