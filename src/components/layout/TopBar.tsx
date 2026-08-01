import { ShoppingBasket } from "lucide-react";

export function TopBar() {
  return (
    <div className="sticky top-0 z-30 border-b border-line bg-nav/95 pt-safe backdrop-blur-sm">
      <div className="mx-auto flex h-12 max-w-lg items-center gap-2.5 px-3 sm:px-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
          <ShoppingBasket className="size-4" aria-hidden />
        </span>
        <p className="truncate text-[15px] font-semibold tracking-tight text-ink">
          Grocery Tracker
        </p>
      </div>
    </div>
  );
}
