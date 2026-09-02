import { LoadingState } from "@/components/layout/LoadingState";

export default function AppLoading() {
  return (
    <div className="flex min-h-[40dvh] items-center justify-center px-4 py-10">
      <LoadingState label="Loading…" />
    </div>
  );
}
