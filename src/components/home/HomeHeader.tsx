import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { SkeletonBlock } from "@/components/skeletons/SkeletonPrimitives";

export function HomeHeader({ title }: { title?: string }) {
  return (
    <header className="home-header">
      <div className="home-brand">
        <span>Grocery Tracker</span>
        {title ? (
          <Link href="/settings" prefetch={false} className="home-settings" aria-label="Settings">
            <SlidersHorizontal size={17} strokeWidth={1.6} aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className="home-settings" />
        )}
      </div>
      {title ? (
        <div className="home-intro">
          <h1>{title}</h1>
          <p>Your grocery spend and credit at a glance.</p>
        </div>
      ) : (
        <div aria-hidden className="home-intro">
          <SkeletonBlock className="h-9 w-48 max-w-full" />
          <SkeletonBlock className="mt-2 h-4 w-64 max-w-full" />
        </div>
      )}
    </header>
  );
}
