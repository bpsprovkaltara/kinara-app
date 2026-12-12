/**
 * Modul: Konstanta: task.constants.ts
 * Tanggung jawab: Nilai tetap domain atau teknis.
 */

export const TASK_STATUS_OPTIONS = [
  { value: "TODO", label: "Todo", dot: "bg-muted-foreground", color: "text-content-secondary" },
  { value: "IN_PROGRESS", label: "In Progress", dot: "bg-info", color: "text-info" },
  { value: "BLOCKED", label: "Blocked", dot: "bg-destructive", color: "text-destructive" },
  { value: "DONE", label: "Done", dot: "bg-success", color: "text-success" },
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
    badgeClass: "border-success/40 bg-success/10 text-content-primary",
    activeClass: "ring-2 ring-success border-success bg-success/20",
  },
  {
    value: "NILAI_90_95",
    range: "90-95",
    min: 90,
    max: 95,
    label: "Sangat Baik",
    badgeClass: "border-info/40 bg-info/10 text-content-primary",
    activeClass: "ring-2 ring-info border-info bg-info/20",
  },
  {
    value: "NILAI_85_90",
    range: "85-90",
    min: 85,
    max: 90,
    label: "Baik",
    badgeClass: "border-primary/40 bg-primary/10 text-content-primary",
    activeClass: "ring-2 ring-primary border-primary bg-primary/20",
  },
  {
    value: "NILAI_80_85",
    range: "80-85",
    min: 80,
    max: 85,
    label: "Cukup Baik",
    badgeClass: "border-warning/40 bg-warning/10 text-content-primary",
    activeClass: "ring-2 ring-warning border-warning bg-warning/20",
  },
  {
    value: "NILAI_75_80",
    range: "75-80",
    min: 75,
    max: 80,
    label: "Memadai",
    badgeClass: "border-brand-accent/40 bg-brand-accent/10 text-content-primary",
    activeClass: "ring-2 ring-brand-accent border-brand-accent bg-brand-accent/20",
  },
  {
    value: "NILAI_70_75",
    range: "70-75",
    min: 70,
    max: 75,
    label: "Perlu Perbaikan",
    badgeClass: "border-destructive/40 bg-destructive/10 text-content-primary",
    activeClass: "ring-2 ring-destructive border-destructive bg-destructive/20",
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
