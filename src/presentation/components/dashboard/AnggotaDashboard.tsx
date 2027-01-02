"use client";


/**
 * Modul: Komponen: AnggotaDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { StatStrip } from "@/presentation/components/shared/stat-strip";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import { TimSayaSection, TaskTerbaruSection } from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: AnggotaDashboard. */
export function AnggotaDashboard({ session: _ }: Props) {
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <div className="space-y-6">
      {stats && <StatStrip
        label="Ringkasan kinerja saya"
        items={[
          { label: "RK Anggota Saya", value: stats.personalRkCount },
          {
            label: "Task Selesai",
            value: `${stats.personalTaskCount} / ${stats.personalTaskTotal}`,
            detail: stats.personalTaskTotal ? stats.personalTaskPercentage : "Belum ada data",
          },
          { label: "Rata-rata IKI JPT tim saya", value: stats.ikuWithData ? stats.avgIkuProgress : "Belum ada data" },
        ]}
      />}

      {/* Tim Saya + Task Terbaru */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <TimSayaSection />
        <TaskTerbaruSection />
      </div>
    </div>
  );
}
