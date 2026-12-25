"use client";


/**
 * Modul: Komponen: AuditorDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Target, TrendingUp, FolderKanban, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import {
  RingkasanCapaianSection,
  IkiJptProgressSection,
  CapaianIkiBarSection,
  TargetAspekHeatmapSection,
  LeaderboardSection,
  ProyekAktifSection,
} from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: AuditorDashboard. */
export function AuditorDashboard({ session: _ }: Props) {
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <section
      aria-label="Capaian kinerja auditor"
      tabIndex={0}
      className="space-y-8 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      {/* KPI Cards — org-wide (read-only, same as KEPALA) */}
      <section aria-label="Ringkasan indikator kinerja">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Indikator Kinerja Individu JPT"
            value={stats?.totalIku ?? 0}
            icon={Target}
            iconBgColor="bg-surface-sunken"
            iconColor="text-content-primary"
          />
          <StatCard
            title="Capaian rata-rata IKI JPT"
            value={stats?.avgIkuProgress ?? "0%"}
            icon={TrendingUp}
            iconBgColor="bg-feedback-warning-bg"
            iconColor="text-feedback-warning"
            subtitle="On track"
          />
          <StatCard
            title="Total proyek"
            value={stats?.totalProyek ?? 0}
            icon={FolderKanban}
            iconBgColor="bg-feedback-info-bg"
            iconColor="text-feedback-info"
            subtitle={stats?.proyekBerjalan ?? "0 berjalan"}
          />
          <StatCard
            title="Task diselesaikan"
            value={stats?.totalTask ?? "0 / 0"}
            icon={CheckCircle2}
            iconBgColor="bg-feedback-success-bg"
            iconColor="text-feedback-success"
            subtitle={stats?.taskPercentage ?? "0%"}
          />
        </div>
      </section>

      {/* Ringkasan Capaian */}
      <RingkasanCapaianSection />

      {/* IKI JPT Progress — full width */}
      <IkiJptProgressSection />

      {/* Bar chart + Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <CapaianIkiBarSection />
        <TargetAspekHeatmapSection />
      </div>

      {/* Leaderboard */}
      <LeaderboardSection />

      {/* Proyek Aktif — read-only, no actions */}
      <ProyekAktifSection />
    </section>
  );
}
