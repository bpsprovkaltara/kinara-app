/**
 * Dashboard Layout
 *
 * Layout for authenticated dashboard pages.
 * Uses server-side auth check, wraps children.
 */

import { auth } from "@/infrastructure/auth/auth";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  return <>{children}</>;
}
