"use client";


/**
 * Modul: Halaman: /capaian
 * Tanggung jawab: UI dashboard — data fetching via hooks React Query.
 */

import { PageHeader } from "@/presentation/components/shared/page-header";
import {
  RingkasanCapaianSection,
  IkiJptProgressSection,
  CapaianIkiBarSection,
  TargetAspekHeatmapSection,
  LeaderboardSection,
  ProyekAktifSection,
} from "@/presentation/components/dashboard/dashboard-sections";

export default function CapaianPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Capaian Kinerja"
        description="Pantau progress IKI JPT, proyek, aktivitas, dan peringkat pegawai berdasarkan data terkini."
      />

      <RingkasanCapaianSection />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <IkiJptProgressSection />
        <CapaianIkiBarSection />
      </div>

      <TargetAspekHeatmapSection />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ProyekAktifSection />
        <LeaderboardSection />
      </div>
    </div>
  );
}
