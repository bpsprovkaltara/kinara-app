"use client";


/**
 * Modul: Komponen: KepalaDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Target, TrendingUp, FolderKanban, CheckCircle2, Download } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { Button } from "@/presentation/components/registry-ui/button";
import { useDashboardMetrics } from "@/presentation/hooks/use-dashboard";
import {
  RingkasanCapaianSection,
  IkiJptProgressSection,
  TimSayaSection,
  TaskTerbaruSection,
  CapaianIkiBarSection,
  TargetAspekHeatmapSection,
  LeaderboardSection,
  ProyekAktifSection,
} from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: KepalaDashboard. */
export function KepalaDashboard({ session: _ }: Props) {
  const { data } = useDashboardMetrics();
  const stats = data?.data?.stats;

  return (
    <div className="space-y-8">
      {/* KPI Cards — org-wide */}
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

      {/* Toolbar: Team filter + Export */}
      <div className="flex items-center justify-between">
        <Select defaultValue="all">
          <SelectTrigger className="w-[200px] border-border-subtle" aria-label="Filter tim">
            <SelectValue placeholder="Pilih Tim..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tim</SelectItem>
            <SelectItem value="sp">Tim Sensus Penduduk</SelectItem>
            <SelectItem value="ds">Tim Data Sektoral</SelectItem>
            <SelectItem value="ti">Tim Infrastruktur TI</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" className="border-border-subtle" onClick={() => window.print()}>
          <Download className="h-4 w-4" />
          Export
        </Button>
      </div>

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

      {/* Bar chart + Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <CapaianIkiBarSection />
        <TargetAspekHeatmapSection />
      </div>

      {/* Leaderboard */}
      <LeaderboardSection />

      {/* Proyek Aktif */}
      <ProyekAktifSection showAddButton />
    </div>
  );
}
