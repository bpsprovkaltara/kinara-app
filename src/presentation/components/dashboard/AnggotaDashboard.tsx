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
      <StatStrip
        label="Ringkasan kinerja saya"
        items={[
          { label: "RK Anggota Saya", value: stats?.personalRkCount ?? 0 },
          {
            label: "Task Selesai",
            value: `${stats?.personalTaskCount ?? 0} / ${stats?.personalTaskTotal ?? 0}`,
            detail: stats?.personalTaskPercentage ?? "0%",
          },
          { label: "Rata-rata IKI JPT organisasi", value: stats?.avgIkuProgress ?? "0%" },
        ]}
      />

      {/* Tim Saya + Task Terbaru */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <TimSayaSection count={2} />
        <TaskTerbaruSection />
      </div>
    </div>
  );
}
