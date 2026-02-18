"use client";

import type { Session } from "next-auth";
import { Users2, FileText, FolderKanban, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
import {
  IkiJptProgressSection,
  TimSayaSection,
  TaskTerbaruSection,
  ProyekAktifSection,
} from "./dashboard-sections";

interface Props {
  session: Session;
}

export function KetuaTimDashboard({ session: _ }: Props) {
  return (
    <div className="space-y-8">
      {/* KPI Cards — team */}
      <section aria-label="Ringkasan tim saya">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Anggota Tim"
            value={5}
            icon={Users2}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle="Aktif"
          />
          <StatCard
            title="RK Anggota"
            value={4}
            icon={FileText}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="Disetujui"
          />
          <StatCard
            title="Proyek Tim"
            value={3}
            icon={FolderKanban}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle="Berjalan"
          />
          <StatCard
            title="Task Selesai Tim"
            value="18 / 25"
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle="72%"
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
