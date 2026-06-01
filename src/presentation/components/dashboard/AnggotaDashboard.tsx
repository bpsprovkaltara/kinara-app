"use client";


/**
 * Modul: Komponen: AnggotaDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { FileText, ListTodo, CheckCircle2, Target } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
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
    <div className="space-y-8">
      {/* KPI Cards — personal */}
      <section aria-label="Ringkasan kinerja saya">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="RK Anggota Saya"
            value={stats?.personalRkCount ?? 0}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Aktif"
          />
          <StatCard
            title="Total Task Saya"
            value={stats?.personalTaskTotal ?? 0}
            icon={ListTodo}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="Periode ini"
          />
          <StatCard
            title="Task Selesai"
            value={stats?.personalTaskCount ?? 0}
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle={stats?.personalTaskPercentage ?? "0%"}
          />
          <StatCard
            title="Rata-rata IKI JPT"
            value={stats?.avgIkuProgress ?? "0%"}
            icon={Target}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle="Capaian Organisasi"
          />
        </div>
      </section>

      {/* Tim Saya + Task Terbaru */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <TimSayaSection count={2} />
        <TaskTerbaruSection />
      </div>
    </div>
  );
}
