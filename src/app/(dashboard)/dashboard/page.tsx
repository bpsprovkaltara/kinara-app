"use client";

import { useEffect, useState } from "react";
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
  const [isKetuaTim, setIsKetuaTim] = useState(false);
  const [ketuaChecked, setKetuaChecked] = useState(false);

  const role = session?.user?.pegawai?.role;
  const pegawaiId = session?.user?.pegawai?.id;

  const isPPK = role === "PPK";
  const isAdminHR = role === "ADMIN_HR";
  const isAtasan = role === "ATASAN";
  const isAuditor = role === "AUDITOR";

  // Fetch isKetuaTim for PEGAWAI role users (same pattern as sidebar)
  useEffect(() => {
    if (!pegawaiId || isPPK || isAdminHR || isAtasan || isAuditor) {
      setIsKetuaTim(false);
      setKetuaChecked(true);
      return;
    }

    const controller = new AbortController();

    async function checkKetuaTim() {
      try {
        const response = await fetch("/api/v1/anggota-tim/check-ketua", {
          signal: controller.signal,
        });
        if (response.ok) {
          const data = await response.json();
          setIsKetuaTim(data.isKetuaTim);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setIsKetuaTim(false);
      } finally {
        setKetuaChecked(true);
      }
    }

    checkKetuaTim();

    return () => {
      controller.abort();
    };
  }, [pegawaiId, isPPK, isAdminHR, isAtasan, isAuditor]);

  const isLoading = status === "loading" || (!isPPK && !isAdminHR && !isAtasan && !isAuditor && !ketuaChecked);

  function renderContent() {
    if (!session) return null;

    if (isPPK) return <PPKDashboard session={session} />;
    if (isAdminHR) return <AdminHRDashboard session={session} />;
    if (isAtasan) return <AtasanDashboard session={session} />;
    if (isAuditor) return <AuditorDashboard session={session} />;
    if (isKetuaTim) return <KetuaTimDashboard session={session} />;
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
