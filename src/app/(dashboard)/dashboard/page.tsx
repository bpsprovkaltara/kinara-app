/**
 * Modul: Halaman: /dashboard
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { redirect } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";

import { PPKDashboard } from "@/presentation/components/dashboard/PPKDashboard";
import { AdminHRDashboard } from "@/presentation/components/dashboard/AdminHRDashboard";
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
    if (role === "PPK") return <PPKDashboard session={session!} />;
    if (role === "ADMIN_HR") return <AdminHRDashboard session={session!} />;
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
