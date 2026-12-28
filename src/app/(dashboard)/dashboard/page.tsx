/**
 * Modul: Halaman: /dashboard
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { redirect } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";

import { KepalaDashboard } from "@/presentation/components/dashboard/KepalaDashboard";
import { UmumDashboard } from "@/presentation/components/dashboard/UmumDashboard";
import { AnggotaDashboard } from "@/presentation/components/dashboard/AnggotaDashboard";
import { AuditorDashboard } from "@/presentation/components/dashboard/AuditorDashboard";
import { KetuaTimDashboard } from "@/presentation/components/dashboard/KetuaTimDashboard";
import { isKetuaOfAnyActiveTim } from "@/application/policies/team-membership";
import { hasKepalaRights } from "@/shared/constants/role.constants";

export default async function DashboardPage() {
  const session = await getSafeSession();

  if (!session) {
    redirect("/login");
  }

  const role = session.user?.pegawai?.role;
  const pegawaiId = session.user?.pegawai?.id;

  // Ketua Tim bukan role: dibaca dari keanggotaan tim aktif (ADR 0010).
  const isKetuaTim = role === "PEGAWAI" && pegawaiId
    ? await isKetuaOfAnyActiveTim(prisma, pegawaiId)
    : false;

  function renderDashboard() {
    if (hasKepalaRights(role)) return <KepalaDashboard session={session!} />;
    if (role === "UMUM") return <UmumDashboard session={session!} />;
    if (role === "AUDITOR") return <AuditorDashboard session={session!} />;
    if (isKetuaTim) return <KetuaTimDashboard session={session!} />;
    
    return <AnggotaDashboard session={session!} />;
  }

  return (
    <>
      {renderDashboard()}
    </>
  );
}
