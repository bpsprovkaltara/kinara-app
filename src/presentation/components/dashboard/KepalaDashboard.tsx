"use client";


/**
 * Modul: Komponen: KepalaDashboard.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import type { Session } from "next-auth";
import { Download } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/registry-ui/select";
import { Button } from "@/presentation/components/registry-ui/button";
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
  return (
    <div className="space-y-6">
      <RingkasanCapaianSection
        action={
          <>
            <Select defaultValue="all">
              <SelectTrigger className="w-[160px] sm:w-[200px] border-border-subtle" aria-label="Filter tim">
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
          </>
        }
      />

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
