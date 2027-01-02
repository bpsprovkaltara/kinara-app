"use client";


/**
 * Modul: Komponen: KetuaTimDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { StatStrip } from "@/presentation/components/shared/stat-strip";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import {
  IkiJptProgressSection,
  TimSayaSection,
  TaskTerbaruSection,
  ProyekAktifSection,
} from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: KetuaTimDashboard. */
export function KetuaTimDashboard({ session: _ }: Props) {
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <div className="space-y-6">
      {stats && <StatStrip
        label="Ringkasan tim saya"
        items={[
          { label: "Anggota Tim", value: stats.ketuaAnggota },
          { label: "RK Anggota", value: stats.ketuaRkAnggota },
          {
            label: "Proyek Tim",
            value: stats.ketuaProyek,
            detail: stats.ketuaProyekBerjalan,
          },
          {
            label: "Task Selesai Tim",
            value: stats.ketuaTask,
            detail: stats.hasKetuaTasks ? stats.ketuaTaskPercentage : "Belum ada data",
          },
        ]}
      />}

      {/* IKI JPT Progress + Tim Saya & Task */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2">
          <IkiJptProgressSection />
        </section>
        <div className="space-y-6">
          <TimSayaSection />
          <TaskTerbaruSection />
        </div>
      </div>

      {/* Proyek Aktif — Ketua Tim can add */}
      <ProyekAktifSection showAddButton />
    </div>
  );
}
