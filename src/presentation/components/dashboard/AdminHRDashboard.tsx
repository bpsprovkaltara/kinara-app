"use client";


/**
 * Modul: Komponen: AdminHRDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Users, UserCheck, Users2, UserPlus } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import { TimSayaSection, LeaderboardSection } from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: AdminHRDashboard. */
export function AdminHRDashboard({ session: _ }: Props) {
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <div className="space-y-8">
      {/* KPI Cards — HR */}
      <section aria-label="Ringkasan SDM">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Pegawai"
            value={stats?.totalPegawai ?? 0}
            icon={Users}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Terdaftar"
          />
          <StatCard
            title="Pegawai Aktif"
            value={stats?.activePegawai ?? 0}
            icon={UserCheck}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle={stats?.activePegawaiPercentage ?? "0% aktif"}
          />
          <StatCard
            title="Total Tim"
            value={stats?.totalTim ?? 0}
            icon={Users2}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle="Periode berjalan"
          />
          <StatCard
            title="Anggota Terlibat"
            value={stats?.involvedPegawai ?? 0}
            icon={UserPlus}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="Lintas tim"
          />
        </div>
      </section>

      {/* Tim Saya */}
      <TimSayaSection />

      {/* Leaderboard */}
      <LeaderboardSection />
    </div>
  );
}
