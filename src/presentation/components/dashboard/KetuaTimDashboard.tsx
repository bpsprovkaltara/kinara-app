"use client";


/**
 * Modul: Komponen: KetuaTimDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Users2, FileText, FolderKanban, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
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
    <div className="space-y-8">
      {/* KPI Cards — team */}
      <section aria-label="Ringkasan tim saya">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Anggota Tim"
            value={stats?.ketuaAnggota ?? 0}
            icon={Users2}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Aktif"
          />
          <StatCard
            title="RK Anggota"
            value={stats?.ketuaRkAnggota ?? 0}
            icon={FileText}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="Disetujui"
          />
          <StatCard
            title="Proyek Tim"
            value={stats?.ketuaProyek ?? 0}
            icon={FolderKanban}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle={stats?.ketuaProyekBerjalan ?? "0 berjalan"}
          />
          <StatCard
            title="Task Selesai Tim"
            value={stats?.ketuaTask ?? "0 / 0"}
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle={stats?.ketuaTaskPercentage ?? "0%"}
          />
        </div>
      </section>

      {/* IKI JPT Progress + Tim Saya & Task */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2">
          <IkiJptProgressSection />
        </section>
        <div className="space-y-6">
          <TimSayaSection count={1} />
          <TaskTerbaruSection />
        </div>
      </div>

      {/* Proyek Aktif — Ketua Tim can add */}
      <ProyekAktifSection showAddButton />
    </div>
  );
}
