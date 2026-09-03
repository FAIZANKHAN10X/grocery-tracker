import { SkeletonCard, SkeletonHero, SkeletonList, SkeletonStats } from "@/components/layout/LoadingState";

export default function AppLoading() {
  return (
    <div className="mx-auto max-w-lg animate-page space-y-3 px-4 py-4">
      <SkeletonHero />
      <SkeletonStats />
      <SkeletonList rows={3} />
      <SkeletonCard className="h-24" />
    </div>
  );
}
