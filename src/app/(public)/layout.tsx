import type { ReactNode } from "react";
import { AuthProvider } from "@/contexts/AuthProvider";

/**
 * Public routes (sign-in, blocked, etc.) get an unseeded auth provider:
 * it hydrates the browser session in the background, but no protected
 * server content depends on it.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
