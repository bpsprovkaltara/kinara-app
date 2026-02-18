"use client";

import type { Session } from "next-auth";
import { Users, FolderKanban, TrendingUp, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";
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

export function AtasanDashboard({ session }: Props) {
  const unitName = session?.user?.pegawai?.unitKerja?.name ?? "Unit Anda";

  return (
    <div className="space-y-8">
      {/* KPI Cards — unit kerja */}
      <section aria-label={`Ringkasan unit ${unitName}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Pegawai di Unit"
            value={12}
            icon={Users}
            iconBgColor="bg-navy-50"
            iconColor="text-navy-700"
            subtitle={unitName}
          />
          <StatCard
            title="Proyek Unit"
            value={6}
            icon={FolderKanban}
            iconBgColor="bg-sky-50"
            iconColor="text-sky-700"
            subtitle="3 berjalan"
          />
          <StatCard
            title="Capaian Rata-rata"
            value="81%"
            icon={TrendingUp}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-700"
            subtitle="On track"
          />
          <StatCard
            title="Task Selesai Unit"
            value="28 / 35"
            icon={CheckCircle2}
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            subtitle="80%"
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
