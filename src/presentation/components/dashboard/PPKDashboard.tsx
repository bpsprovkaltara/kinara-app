"use client";

import type { Session } from "next-auth";
import { Target, TrendingUp, FolderKanban, CheckCircle2, Download } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { Button } from "@/presentation/components/ui/button";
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

export function PPKDashboard({ session: _ }: Props) {
  return (
    <div className="space-y-8">
      {/* KPI Cards — org-wide */}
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

      {/* Toolbar: Team filter + Export */}
      <div className="flex items-center justify-between">
        <Select defaultValue="all">
          <SelectTrigger className="w-[200px] border-warm-200">
            <SelectValue placeholder="Pilih Tim..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tim</SelectItem>
            <SelectItem value="sp">Tim Sensus Penduduk</SelectItem>
            <SelectItem value="ds">Tim Data Sektoral</SelectItem>
            <SelectItem value="ti">Tim Infrastruktur TI</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" className="border-warm-200">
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
