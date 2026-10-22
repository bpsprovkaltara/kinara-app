/**
 * Modul: Komponen: dashboard-data.ts
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

// Demo data for dashboard sections — will be replaced with API hooks

export const ikiJptProgress = [
  { code: "01", name: "Peningkatan Kualitas Data Statistik", rkKetua: 3, target: 25, progress: 92 },
  { code: "02", name: "Percepatan Transformasi Digital", rkKetua: 2, target: 20, progress: 68 },
  { code: "03", name: "Optimalisasi Pelayanan Publik", rkKetua: 4, target: 20, progress: 85 },
  { code: "04", name: "Penguatan Tata Kelola Internal", rkKetua: 2, target: 15, progress: 45 },
  { code: "05", name: "Pengembangan SDM Berbasis Kompetensi", rkKetua: 1, target: 20, progress: 71 },
];

export const teams = [
  { initials: "SP", name: "Tim Sensus Penduduk", members: 5, role: "Ketua", avatars: ["Budi S.", "Siti R."], extra: 3, bgColor: "bg-navy-800" },
  { initials: "DS", name: "Tim Data Sektoral", members: 3, role: "Anggota", avatars: ["Dewi W."], extra: 2, bgColor: "bg-amber-600" },
  { initials: "TI", name: "Tim Infrastruktur TI", members: 4, role: "Anggota", avatars: ["Rina H."], extra: 3, bgColor: "bg-navy-600" },
];

export const recentTasks = [
  { name: "Finalisasi kuesioner SP2026", status: "DONE" as const, info: "Selesai hari ini" },
  { name: "Review data kecamatan Q1", status: "IN_PROGRESS" as const, info: "Deadline besok" },
  { name: "Koordinasi petugas lapangan", status: "TODO" as const, info: "Deadline 15 Feb" },
  { name: "Setup server staging", status: "BLOCKED" as const, info: "Menunggu approval" },
];

export const projects = [
  { name: "Survei Sosial Ekonomi Nasional", code: "IKI-01-A", team: "Tim Sensus Penduduk", pic: "Budi S.", status: "BERJALAN", progress: 85, deadline: "28 Mar 2026" },
  { name: "Digitalisasi Arsip Kabupaten", code: "IKI-02-B", team: "Tim Infrastruktur TI", pic: "Rina H.", status: "BERJALAN", progress: 52, deadline: "15 Apr 2026" },
  { name: "Penyusunan Laporan Tahunan", code: "IKI-03-A", team: "Tim Data Sektoral", pic: "Dewi W.", status: "BERJALAN", progress: 93, deadline: "20 Feb 2026" },
  { name: "Pelatihan Enumerator Baru", code: "IKI-05-A", team: "Tim Sensus Penduduk", pic: "Siti R.", status: "DRAFT", progress: 10, deadline: "30 May 2026" },
];

export const overviewScores = [
  { label: "IKI JPT Capaian", value: 78, color: "stroke-navy-700" },
  { label: "Target Aspek", value: 70, color: "stroke-amber-500" },
  { label: "Proyek", value: 85, color: "stroke-emerald-500" },
  { label: "Task", value: 67, color: "stroke-sky-500" },
];

export const ikuAchievements = [
  { code: "IKI JPT-01", name: "Peningkatan Kualitas Data", percentage: 92 },
  { code: "IKI JPT-02", name: "Transformasi Digital", percentage: 68 },
  { code: "IKI JPT-03", name: "Pelayanan Publik", percentage: 85 },
  { code: "IKI JPT-04", name: "Tata Kelola Internal", percentage: 45 },
  { code: "IKI JPT-05", name: "Pengembangan SDM", percentage: 71 },
];

export const heatmapData = [
  { iku: "IKI JPT-01", kuantitas: 95, kualitas: 88, waktu: 92, biaya: 90 },
  { iku: "IKI JPT-02", kuantitas: 70, kualitas: 65, waktu: 72, biaya: 60 },
  { iku: "IKI JPT-03", kuantitas: 88, kualitas: 82, waktu: 85, biaya: 80 },
  { iku: "IKI JPT-04", kuantitas: 50, kualitas: 42, waktu: 48, biaya: 40 },
  { iku: "IKI JPT-05", kuantitas: 75, kualitas: 70, waktu: 68, biaya: 72 },
];

export const leaderboard = [
  { rank: 1, name: "Rina Hartati", team: "Tim Infrastruktur TI", rkCount: 2, taskCompletion: "18/20", achievement: 92, status: "AKTIF" as const },
  { rank: 2, name: "Budi Santoso", team: "Tim Sensus Penduduk", rkCount: 3, taskCompletion: "14/18", achievement: 85, status: "AKTIF" as const },
  { rank: 3, name: "Dewi Wulandari", team: "Tim Data Sektoral", rkCount: 2, taskCompletion: "12/15", achievement: 80, status: "AKTIF" as const },
  { rank: 4, name: "Siti Rahayu", team: "Tim Sensus Penduduk", rkCount: 1, taskCompletion: "8/12", achievement: 72, status: "AKTIF" as const },
  { rank: 5, name: "Ahmad Fauzi", team: "Tim Data Sektoral", rkCount: 1, taskCompletion: "6/10", achievement: 55, status: "AKTIF" as const },
];

export const taskStatusStyles: Record<string, { border: string; bg: string; done?: boolean; dot?: boolean }> = {
  DONE: { border: "border-emerald-500 bg-emerald-500", bg: "", done: true },
  IN_PROGRESS: { border: "border-amber-400 bg-amber-50", bg: "" },
  TODO: { border: "border-navy-200 bg-white", bg: "" },
  BLOCKED: { border: "border-red-300 bg-red-50", bg: "", dot: true },
  REVIEW: { border: "border-violet-400 bg-violet-50", bg: "" },
  REVIEWED: { border: "border-indigo-400 bg-indigo-50", bg: "" },
  REVISI: { border: "border-orange-400 bg-orange-50", bg: "" },
};

/** Komponen: getHeatColor. */
export function getHeatColor(val: number) {
  if (val >= 80) return "bg-emerald-500 text-white";
  if (val >= 60) return "bg-amber-400 text-white";
  if (val >= 40) return "bg-orange-400 text-white";
  return "bg-red-400 text-white";
}
