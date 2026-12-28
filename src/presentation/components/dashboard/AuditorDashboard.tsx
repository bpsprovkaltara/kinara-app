"use client";


/**
 * Modul: Komponen: AuditorDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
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
  return (
    <section
      aria-label="Capaian kinerja auditor"
      tabIndex={0}
      className="space-y-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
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
