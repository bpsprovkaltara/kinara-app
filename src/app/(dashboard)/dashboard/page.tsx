/**
 * Modul: Halaman: /dashboard
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { redirect } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";

import { KepalaDashboard } from "@/presentation/components/dashboard/KepalaDashboard";
import { UmumDashboard } from "@/presentation/components/dashboard/UmumDashboard";
import { AtasanDashboard } from "@/presentation/components/dashboard/AtasanDashboard";
import { AnggotaDashboard } from "@/presentation/components/dashboard/AnggotaDashboard";
import { AuditorDashboard } from "@/presentation/components/dashboard/AuditorDashboard";
import { KetuaTimDashboard } from "@/presentation/components/dashboard/KetuaTimDashboard";

export default async function DashboardPage() {
  const session = await getSafeSession();

  if (!session) {
    redirect("/login");
  }

  const role = session.user?.pegawai?.role;
  const pegawaiId = session.user?.pegawai?.id;

  const isKetuaTim = role === "PEGAWAI" && pegawaiId
    ? await prisma.anggotaTim.findFirst({
        where: {
          pegawaiId,
          isKetua: true,
          deletedAt: null
        }
      })
    : null;

  function renderDashboard() {
    if (role === "KEPALA") return <KepalaDashboard session={session!} />;
    if (role === "UMUM") return <UmumDashboard session={session!} />;
    if (role === "ATASAN") return <AtasanDashboard session={session!} />;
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
