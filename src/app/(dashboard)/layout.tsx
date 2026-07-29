/**
 * Dashboard Layout
 *
 * Layout for authenticated dashboard pages.
 * Uses server-side auth check, wraps children.
 */

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { redirect } from "next/navigation";
import { AppShell } from "@/presentation/components/layout/app-shell";

/**
 * Layout halaman terautentikasi.
 * getSafeSession menghindari JWTSessionError log saat cookie stale.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSafeSession();

  if (!session) {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
