"use client";

import { useSession } from "next-auth/react";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { PPKDashboard } from "@/presentation/components/dashboard/PPKDashboard";
import { AdminHRDashboard } from "@/presentation/components/dashboard/AdminHRDashboard";
import { AtasanDashboard } from "@/presentation/components/dashboard/AtasanDashboard";
import { KetuaTimDashboard } from "@/presentation/components/dashboard/KetuaTimDashboard";
import { AnggotaDashboard } from "@/presentation/components/dashboard/AnggotaDashboard";
import { AuditorDashboard } from "@/presentation/components/dashboard/AuditorDashboard";

export default function DashboardPage() {
  const { data: session, status } = useSession();

  const role = session?.user?.pegawai?.role;

  const isLoading = status === "loading";

  function renderContent() {
    if (!session) return null;

    if (role === "PPK") return <PPKDashboard session={session} />;
    if (role === "ADMIN_HR") return <AdminHRDashboard session={session} />;
    if (role === "ATASAN") return <AtasanDashboard session={session} />;
    if (role === "AUDITOR") return <AuditorDashboard session={session} />;
 
    return <AnggotaDashboard session={session} />;
  }

  return (
    <AppShell title="Dashboard" description="Ringkasan capaian kinerja periode berjalan">
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy-700" />
        </div>
      ) : (
        renderContent()
      )}
    </AppShell>
  );
}
