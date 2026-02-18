"use client";

import type { Session } from "next-auth";
import { FileText, ListTodo, CheckCircle2, Target } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { TimSayaSection, TaskTerbaruSection } from "./dashboard-sections";

interface Props {
  session: Session;
}

export function AnggotaDashboard({ session: _ }: Props) {
  return (
    <div className="space-y-8">
      {/* KPI Cards — personal */}
      <section aria-label="Ringkasan kinerja saya">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="RK Anggota Saya"
            value={2}
            icon={FileText}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Aktif"
          />
          <StatCard
            title="Total Task Saya"
            value={12}
            icon={ListTodo}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="Periode ini"
          />
          <StatCard
            title="Task Selesai"
            value={8}
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle="67%"
          />
          <StatCard
            title="IKI Tercapai"
            value="3 / 5"
            icon={Target}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle="60%"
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
