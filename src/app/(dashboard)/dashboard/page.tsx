import { auth } from "@/infrastructure/auth/auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { PPKDashboard } from "@/presentation/components/dashboard/PPKDashboard";
import { AdminHRDashboard } from "@/presentation/components/dashboard/AdminHRDashboard";
import { AtasanDashboard } from "@/presentation/components/dashboard/AtasanDashboard";
import { AnggotaDashboard } from "@/presentation/components/dashboard/AnggotaDashboard";
import { AuditorDashboard } from "@/presentation/components/dashboard/AuditorDashboard";

export default async function DashboardPage() {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  const role = session.user?.pegawai?.role;

  function renderDashboard() {
    if (role === "PPK") return <PPKDashboard session={session!} />;
    if (role === "ADMIN_HR") return <AdminHRDashboard session={session!} />;
    if (role === "ATASAN") return <AtasanDashboard session={session!} />;
    if (role === "AUDITOR") return <AuditorDashboard session={session!} />;
    
    
    return <AnggotaDashboard session={session!} />;
  }

  return (
    <AppShell 
      title="Dashboard" 
      description="Ringkasan capaian kinerja periode berjalan"
    >
      {renderDashboard()}
    </AppShell>
  );
}
