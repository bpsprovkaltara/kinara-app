"use client";

import type { Session } from "next-auth";
import { Target, TrendingUp, FolderKanban, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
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

export function AuditorDashboard({ session: _ }: Props) {
  return (
    <div className="space-y-8">
      {/* KPI Cards — org-wide (read-only, same as PPK) */}
      <section aria-label="Ringkasan indikator kinerja">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Indikator Kinerja Individu JPT"
            value={12}
            icon={Target}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            trend={{ value: "2 baru", positive: true }}
          />
          <StatCard
            title="Capaian rata-rata IKI JPT"
            value="78.5%"
            icon={TrendingUp}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="On track"
          />
          <StatCard
            title="Total proyek"
            value={15}
            icon={FolderKanban}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle="8 berjalan"
          />
          <StatCard
            title="Task diselesaikan"
            value="42 / 63"
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle="67%"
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
    </div>
  );
}
