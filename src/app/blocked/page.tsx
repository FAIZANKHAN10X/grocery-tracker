"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui";
import { BrandMark } from "@/components/layout/BrandMark";
import { useAuth } from "@/contexts/AuthProvider";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

/**
 * Shown by the middleware gate to authenticated users whose Google
 * account is not on this private deployment's allowlist.
 */
export default function BlockedPage() {
  useDocumentTitle("Access blocked");
  const router = useRouter();
  const { signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.replace("/login");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 text-center">
      <BrandMark className="size-14 drop-shadow-md" />
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">
        Private application
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
        This Grocery Tracker is personal, and your Google account is not
        authorized to use it.
      </p>
      <Button
        variant="secondary"
        className="mt-6"
        onClick={() => void handleSignOut()}
      >
        <LogOut className="size-4" aria-hidden />
        Sign out
      </Button>
    </main>
  );
}
