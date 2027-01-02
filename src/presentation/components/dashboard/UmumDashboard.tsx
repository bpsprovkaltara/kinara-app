"use client";


/**
 * Modul: Komponen: UmumDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { StatStrip } from "@/presentation/components/shared/stat-strip";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import { TimSayaSection, LeaderboardSection } from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: UmumDashboard. */
export function UmumDashboard({ session: _ }: Props) {
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <div className="space-y-6">
      {stats && <StatStrip
        label="Ringkasan SDM"
        items={[
          { label: "Total Pegawai", value: stats.totalPegawai },
          {
            label: "Pegawai Aktif",
            value: stats.activePegawai,
            detail: stats.totalPegawai ? stats.activePegawaiPercentage.replace(/ aktif$/, "") : "Belum ada data",
          },
          { label: "Total Tim", value: stats.totalTim },
          { label: "Anggota Terlibat", value: stats.involvedPegawai },
        ]}
      />}

      {/* Tim Saya */}
      <TimSayaSection />

      {/* Leaderboard */}
      <LeaderboardSection />
    </div>
  );
}
