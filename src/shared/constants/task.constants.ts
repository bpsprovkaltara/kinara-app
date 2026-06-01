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
