/**
 * Dashboard Layout
 *
 * Layout for authenticated dashboard pages.
 * Uses server-side auth check, wraps children.
 */

import { auth } from "@/infrastructure/auth/auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/presentation/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
