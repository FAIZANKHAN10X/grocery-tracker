import { BrandMark } from "./BrandMark";

export function TopBar() {
  return (
    <div className="sticky top-0 z-30 border-b border-line bg-nav/95 pt-safe backdrop-blur-sm">
      <div className="mx-auto flex h-12 max-w-lg items-center gap-2.5 px-3 sm:px-4">
        <BrandMark className="size-8 shrink-0 drop-shadow-sm" />
        <p className="truncate text-[15px] font-semibold tracking-tight text-ink">
          Grocery Tracker
        </p>
      </div>
    </div>
  );
}
