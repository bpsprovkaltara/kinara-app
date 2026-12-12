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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="Golongan"
        value={pegawai.golongan}
        icon={Award}
        iconBgColor="bg-brand-primary/10"
        iconColor="text-brand-primary"
      />
      <StatCard
        title="Jenis Jabatan"
        value={JENIS_JABATAN_LABELS[pegawai.jenisJabatan] || pegawai.jenisJabatan}
        icon={User}
        iconBgColor="bg-feedback-info-bg"
        iconColor="text-feedback-info"
      />
      <StatCard
        title="Unit Kerja"
        value={pegawai.unitKerja?.code || "-"}
        icon={Building}
        iconBgColor="bg-feedback-warning-bg"
        iconColor="text-feedback-warning"
      />
      <StatCard
        title="Masa Kerja"
        value={calculateMasaKerja(pegawai.tanggalMasuk)}
        icon={Calendar}
        iconBgColor="bg-feedback-success-bg"
        iconColor="text-feedback-success"
      />
    </div>
  );
}
