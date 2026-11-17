"use client";

/**
 * Helper, konstanta, dan komponen kecil untuk halaman detail pegawai.
 * Dipisahkan dari page agar dapat dipakai ulang oleh sub-komponen lain.
 */

import { Badge } from "@/presentation/components/registry-ui/badge";

/** Mapping status pegawai ke kelas Tailwind untuk badge. */
export const STATUS_BADGE_STYLES: Record<string, string> = {
  AKTIF: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CUTI: "bg-amber-50 text-amber-700 border-amber-200",
  PENSIUN: "bg-navy-50 text-navy-600 border-navy-200",
  PINDAH: "bg-blue-50 text-blue-700 border-blue-200",
  NON_AKTIF: "bg-red-50 text-red-600 border-red-200",
};

/** Label tampilan untuk setiap status pegawai. */
export const STATUS_LABELS: Record<string, string> = {
  AKTIF: "Aktif",
  CUTI: "Cuti",
  PENSIUN: "Pensiun",
  PINDAH: "Pindah",
  NON_AKTIF: "Non-Aktif",
};

/** Label tampilan untuk setiap jenis jabatan. */
export const JENIS_JABATAN_LABELS: Record<string, string> = {
  JPT: "Jabatan Pimpinan Tinggi",
  ADMINISTRATOR: "Administrator",
  PENGAWAS: "Pengawas",
  PELAKSANA: "Pelaksana",
  FUNGSIONAL: "Fungsional",
};

/** Opsi role organisasi untuk select di form edit. */
export const ROLE_OPTIONS = [
  { value: "PPK", label: "PPK" },
  { value: "ADMIN_HR", label: "ADMIN HR" },
  { value: "ATASAN", label: "Atasan" },
  { value: "PEGAWAI", label: "Pegawai" },
  { value: "AUDITOR", label: "Auditor" },
];

/**
 * Badge warna berdasarkan status kepegawaian.
 * Menggunakan STATUS_BADGE_STYLES dan STATUS_LABELS.
 */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`${STATUS_BADGE_STYLES[status] || "bg-warm-100 text-navy-500 border-warm-200"} rounded-full text-[11px]`}
    >
      {STATUS_LABELS[status] || status}
    </Badge>
  );
}

/**
 * Format string tanggal ISO menjadi format lokal Indonesia.
 * Mengembalikan "-" jika nilai kosong atau undefined.
 */
export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Hitung masa kerja pegawai dari tanggal masuk hingga sekarang.
 * Mengembalikan string "X tahun Y bulan" atau "-" jika tidak ada tanggal.
 */
export function calculateMasaKerja(tanggalMasuk?: string | null): string {
  if (!tanggalMasuk) return "-";
  const start = new Date(tanggalMasuk);
  const now = new Date();
  const years = now.getFullYear() - start.getFullYear();
  const months = now.getMonth() - start.getMonth();

  const totalMonths = years * 12 + months;
  const displayYears = Math.floor(totalMonths / 12);
  const displayMonths = totalMonths % 12;

  if (displayYears > 0 && displayMonths > 0) {
    return `${displayYears} tahun ${displayMonths} bulan`;
  } else if (displayYears > 0) {
    return `${displayYears} tahun`;
  } else {
    return `${displayMonths} bulan`;
  }
}
