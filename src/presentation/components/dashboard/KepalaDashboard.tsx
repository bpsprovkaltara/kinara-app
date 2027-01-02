"use client";


/**
 * Modul: Komponen: KepalaDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Download } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import {
  RingkasanCapaianSection,
  IkiJptProgressSection,
  TimSayaSection,
  TaskTerbaruSection,
  CapaianIkiBarSection,
  LeaderboardSection,
  ProyekAktifSection,
} from "./dashboard-sections";

interface Props {
  session: Session;
}

/** Komponen: KepalaDashboard. */
export function KepalaDashboard({ session: _ }: Props) {
  return (
    <div className="space-y-6">
      <RingkasanCapaianSection
        action={
          <Button variant="outline" className="border-border-subtle" onClick={() => window.print()}>
            <Download className="h-4 w-4" />
            Export
          </Button>
        }
      />

      {/* IKI JPT Progress + Tim & Task */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2">
          <IkiJptProgressSection />
        </section>
        <div className="space-y-6">
          <TimSayaSection title="Tim" />
          <TaskTerbaruSection />
        </div>
      </div>

      <CapaianIkiBarSection />

      {/* Leaderboard */}
      <LeaderboardSection />

      {/* Proyek Aktif */}
      <ProyekAktifSection showAddButton />
    </div>
  );
}
