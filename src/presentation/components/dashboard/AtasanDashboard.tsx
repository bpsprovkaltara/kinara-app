"use client";


/**
 * Modul: Komponen: AtasanDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Users, FolderKanban, TrendingUp, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import {
  RingkasanCapaianSection,
  IkiJptProgressSection,
  TimSayaSection,
  TaskTerbaruSection,
  ProyekAktifSection,
} from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: AtasanDashboard. */
export function AtasanDashboard({ session }: Props) {
  const unitName = session?.user?.pegawai?.unitKerja?.name ?? "Unit Anda";
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <div className="space-y-8">
      {/* KPI Cards — unit kerja */}
      <section aria-label={`Ringkasan unit ${unitName}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Pegawai di Unit"
            value={stats?.unitPegawai ?? 0}
            icon={Users}
            iconBgColor="bg-surface-sunken"
            iconColor="text-content-primary"
            subtitle={unitName}
          />
          <StatCard
            title="Proyek Unit"
            value={stats?.unitProyek ?? 0}
            icon={FolderKanban}
            iconBgColor="bg-feedback-info-bg"
            iconColor="text-feedback-info"
            subtitle={stats?.unitProyekBerjalan ?? "0 berjalan"}
          />
          <StatCard
            title="Capaian Rata-rata"
            value={stats?.avgIkuProgress ?? "0%"}
            icon={TrendingUp}
            iconBgColor="bg-feedback-warning-bg"
            iconColor="text-feedback-warning"
            subtitle="On track"
          />
          <StatCard
            title="Task Selesai Unit"
            value={stats?.unitTask ?? "0 / 0"}
            icon={CheckCircle2}
            iconBgColor="bg-feedback-success-bg"
            iconColor="text-feedback-success"
            subtitle={stats?.unitTaskPercentage ?? "0%"}
          />
        </div>
      </section>

      {/* Ringkasan Capaian */}
      <RingkasanCapaianSection />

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

      {/* Proyek Aktif — read-only */}
      <ProyekAktifSection />
    </div>
  );
}
