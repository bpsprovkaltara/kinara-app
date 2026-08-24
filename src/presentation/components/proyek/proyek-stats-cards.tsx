"use client";

/**
 * Komponen: ProyekStatsCards
 * Tanggung jawab: Menampilkan 4 kartu statistik ringkasan proyek.
 * Menerima nilai hitungan dari page — tidak ada state/query di sini.
 */

import { FolderKanban, Loader2, Pencil, Calendar } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";

interface ProyekStatsCardsProps {
  /** Total seluruh proyek (termasuk semua status). */
  total: number;
  /** Jumlah proyek berstatus BERJALAN. */
  berjalan: number;
  /** Jumlah proyek berstatus DRAFT. */
  draft: number;
  /** Jumlah proyek berstatus SELESAI. */
  selesai: number;
}

/** Blok 4 kartu statistik di bagian atas halaman proyek. */
export function ProyekStatsCards({
  total,
  berjalan,
  draft,
  selesai,
}: ProyekStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="Total Proyek"
        value={total}
        icon={FolderKanban}
        iconBgColor="bg-navy-50"
        iconColor="text-navy-700"
      />
      <StatCard
        title="Berjalan"
        value={berjalan}
        icon={Loader2}
        iconBgColor="bg-sky-50"
        iconColor="text-sky-700"
      />
      <StatCard
        title="Draft"
        value={draft}
        icon={Pencil}
        iconBgColor="bg-amber-50"
        iconColor="text-amber-700"
      />
      <StatCard
        title="Selesai"
        value={selesai}
        icon={Calendar}
        iconBgColor="bg-emerald-50"
        iconColor="text-emerald-700"
      />
    </div>
  );
}
