"use client";

/**
 * Grid 4 StatCard ringkasan: golongan, jenis jabatan, unit kerja, masa kerja.
 */

import { StatCard } from "@/presentation/components/shared/stat-card";
import { User, Building, Calendar, Award } from "lucide-react";
import { JENIS_JABATAN_LABELS, calculateMasaKerja } from "./pegawai-detail.helpers";
import type { PegawaiData } from "@/presentation/hooks/use-pegawai";

interface PegawaiStatsCardsProps {
  /** Data pegawai sebagai sumber nilai kartu statistik. */
  pegawai: PegawaiData;
}

/**
 * Empat kartu statistik ringkasan di bawah hero card:
 * Golongan, Jenis Jabatan, Unit Kerja, dan Masa Kerja.
 */
export function PegawaiStatsCards({ pegawai }: PegawaiStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="Golongan"
        value={pegawai.golongan}
        icon={Award}
        iconBgColor="bg-navy-50"
        iconColor="text-navy-700"
      />
      <StatCard
        title="Jenis Jabatan"
        value={JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
        icon={User}
        iconBgColor="bg-sky-50"
        iconColor="text-sky-700"
      />
      <StatCard
        title="Unit Kerja"
        value={pegawai.unitKerja?.code || "-"}
        icon={Building}
        iconBgColor="bg-amber-50"
        iconColor="text-amber-700"
      />
      <StatCard
        title="Masa Kerja"
        value={calculateMasaKerja(pegawai.tanggalMasuk)}
        icon={Calendar}
        iconBgColor="bg-emerald-50"
        iconColor="text-emerald-700"
      />
    </div>
  );
}
