/**
 * Dashboard Layout
 *
 * Layout for authenticated dashboard pages.
 * Uses server-side auth check, wraps children.
 */

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { redirect } from "next/navigation";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { prisma } from "@/infrastructure/database/prisma/client";
import { isKetuaOfAnyActiveTim } from "@/application/policies/team-membership";
import { isSkpSyncEnabled } from "@/shared/config/kipapp-skp-sync";
import { isMailInboxEnabled } from "@/shared/config/mail-inbox";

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

  // Status ketua tim dihitung di server agar sidebar langsung lengkap pada render
  // pertama, tanpa menunggu fetch /anggota-tim/check-ketua setelah hidrasi.
  const pegawaiId = session.user?.pegawai?.id;
  const isKetuaTim = pegawaiId ? await isKetuaOfAnyActiveTim(prisma, pegawaiId) : false;

  return (
    <AppShell
      initialIsKetuaTim={isKetuaTim}
      kotakMasukEnabled={isMailInboxEnabled()}
      skpSayaEnabled={isSkpSyncEnabled(session.user?.pegawai?.nip)}
    >
      {children}
    </AppShell>
  );
}
