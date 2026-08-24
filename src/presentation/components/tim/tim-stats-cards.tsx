"use client";

/**
 * Komponen: TimStatsCards
 * Tanggung jawab: Menampilkan 4 kartu statistik ringkasan tim.
 * Menerima nilai hitungan dari page — tidak ada state/query di sini.
 */

import { Users2, Building2, FolderKanban } from "lucide-react";
import { StatCard } from "@/presentation/components/shared/stat-card";

interface TimStatsCardsProps {
  /** Total seluruh tim (semua status). */
  total: number;
  /** Jumlah tim yang berstatus aktif. */
  active: number;
  /** Jumlah total anggota dari semua tim. */
  totalAnggota: number;
  /** Jumlah total RK Ketua dari semua tim. */
  totalRK: number;
}

/** Blok 4 kartu statistik di bagian atas halaman tim. */
export function TimStatsCards({ total, active, totalAnggota, totalRK }: TimStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
      <StatCard
        title="Total Tim"
        value={total}
        icon={Users2}
        iconColor="navy"
      />
      <StatCard
        title="Tim Aktif"
        value={active}
        icon={Building2}
        subtitle="Tim yang sedang aktif"
        iconColor="emerald"
      />
      <StatCard
        title="Total Anggota"
        value={totalAnggota}
        icon={Users2}
        subtitle="Semua anggota tim"
        iconColor="sky"
      />
      <StatCard
        title="RK Ketua"
        value={totalRK}
        icon={FolderKanban}
        subtitle="Rencana kinerja"
        iconColor="amber"
      />
    </div>
  );
}
