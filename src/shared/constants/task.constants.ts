/**
 * Modul: Konstanta: task.constants.ts
 * Tanggung jawab: Nilai tetap domain atau teknis.
 */

export const TASK_STATUS_OPTIONS = [
  { value: "TODO", label: "Todo", dot: "bg-navy-300", color: "text-navy-500" },
  { value: "IN_PROGRESS", label: "In Progress", dot: "bg-amber-400", color: "text-amber-600" },
  { value: "BLOCKED", label: "Blocked", dot: "bg-red-400", color: "text-red-500" },
  { value: "DONE", label: "Done", dot: "bg-emerald-500", color: "text-emerald-600" },
];

export const JENIS_TASK_OPTIONS = [
  { value: "LAPORAN", label: "Laporan" },
  { value: "PRESENTASI", label: "Presentasi" },
  { value: "RAPAT_KOORDINASI", label: "Rapat / Koordinasi" },
  { value: "DOKUMEN_ADMINISTRASI", label: "Dokumen / Administrasi" },
  { value: "PENGAWASAN_LAPANGAN", label: "Pengawasan Lapangan" },
];

export const SATUAN_TARGET_OPTIONS = [
  { value: "DOKUMEN", label: "Dokumen" },
  { value: "KEGIATAN", label: "Kegiatan" },
  { value: "LAPORAN", label: "Laporan" },
  { value: "ORANG", label: "Orang" },
];

export const JENIS_TASK_LABELS: Record<string, string> = {
  LAPORAN: "Laporan",
  PRESENTASI: "Presentasi",
  RAPAT_KOORDINASI: "Rapat / Koordinasi",
  DOKUMEN_ADMINISTRASI: "Dokumen / Administrasi",
  PENGAWASAN_LAPANGAN: "Pengawasan Lapangan",
};

export const SATUAN_TARGET_LABELS: Record<string, string> = {
  DOKUMEN: "Dokumen",
  KEGIATAN: "Kegiatan",
  LAPORAN: "Laporan",
  ORANG: "Orang",
};

export const AKTIVITAS_NILAI_RANGES = [
  {
    value: "NILAI_95_100",
    range: "95-100",
    min: 95,
    max: 100,
    label: "Di Atas Ekspektasi",
    badgeClass: "border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-800",
    activeClass: "ring-2 ring-emerald-500 border-emerald-500 bg-gradient-to-r from-emerald-100 to-teal-100",
  },
  {
    value: "NILAI_90_95",
    range: "90-95",
    min: 90,
    max: 95,
    label: "Sangat Baik",
    badgeClass: "border-sky-300 bg-gradient-to-r from-sky-50 to-cyan-50 text-sky-800",
    activeClass: "ring-2 ring-sky-500 border-sky-500 bg-gradient-to-r from-sky-100 to-cyan-100",
  },
  {
    value: "NILAI_85_90",
    range: "85-90",
    min: 85,
    max: 90,
    label: "Baik",
    badgeClass: "border-blue-300 bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-800",
    activeClass: "ring-2 ring-blue-500 border-blue-500 bg-gradient-to-r from-blue-100 to-indigo-100",
  },
  {
    value: "NILAI_80_85",
    range: "80-85",
    min: 80,
    max: 85,
    label: "Cukup Baik",
    badgeClass: "border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 text-amber-800",
    activeClass: "ring-2 ring-amber-500 border-amber-500 bg-gradient-to-r from-amber-100 to-yellow-100",
  },
  {
    value: "NILAI_75_80",
    range: "75-80",
    min: 75,
    max: 80,
    label: "Memadai",
    badgeClass: "border-orange-300 bg-gradient-to-r from-orange-50 to-amber-50 text-orange-800",
    activeClass: "ring-2 ring-orange-500 border-orange-500 bg-gradient-to-r from-orange-100 to-amber-100",
  },
  {
    value: "NILAI_70_75",
    range: "70-75",
    min: 70,
    max: 75,
    label: "Perlu Perbaikan",
    badgeClass: "border-rose-300 bg-gradient-to-r from-rose-50 to-red-50 text-rose-800",
    activeClass: "ring-2 ring-rose-500 border-rose-500 bg-gradient-to-r from-rose-100 to-red-100",
  },
] as const;

export type AktivitasNilaiRange = (typeof AKTIVITAS_NILAI_RANGES)[number]["value"];

export const AKTIVITAS_NILAI_RANGE_VALUES = AKTIVITAS_NILAI_RANGES.map(
  (range) => range.value,
) as [AktivitasNilaiRange, ...AktivitasNilaiRange[]];

export const AKTIVITAS_NILAI_RANGE_LABELS: Record<AktivitasNilaiRange, string> =
  Object.fromEntries(
    AKTIVITAS_NILAI_RANGES.map((range) => [
      range.value,
      `${range.label} (${range.range})`,
    ]),
  ) as Record<AktivitasNilaiRange, string>;
