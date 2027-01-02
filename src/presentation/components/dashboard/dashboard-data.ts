/**
 * Modul: Komponen: dashboard-data.ts
 * Tanggung jawab: Peta gaya dan label presentasi dasbor.
 */

import type { DashboardMetrics } from "@/presentation/hooks/use-dashboard";

export const taskStatusStyles: Record<string, { border: string; label: string; done?: boolean; dot?: boolean }> = {
  DONE: { border: "border-feedback-success bg-feedback-success", label: "Done", done: true },
  IN_PROGRESS: { border: "border-feedback-warning bg-feedback-warning-bg", label: "In Progress" },
  TODO: { border: "border-border-strong bg-card", label: "To-do" },
  BLOCKED: { border: "border-feedback-danger/30 bg-feedback-danger-bg", label: "Blocked", dot: true },
  REVIEW: { border: "border-feedback-info bg-feedback-info-bg", label: "Review" },
  REVIEWED: { border: "border-primary bg-surface-sunken", label: "Sudah Direview" },
  REVISI: { border: "border-feedback-warning bg-feedback-warning/30", label: "Revisi" },
};

// shortcut: use case dasbor masih mengirim kelas Tailwind lama (bgColor/color);
// dipetakan di sini sampai API mengirim kunci semantik.
const teamColors: Record<string, string> = {
  "bg-navy-800": "bg-primary text-primary-foreground",
  "bg-amber-600": "bg-accent text-accent-foreground",
  "bg-navy-600": "bg-secondary text-secondary-foreground",
};

export function getTeamColor(bgColor: string) {
  return teamColors[bgColor] ?? teamColors["bg-navy-800"];
}

const scoreStrokes: Record<string, string> = {
  "IKI JPT Capaian": "stroke-chart-1",
  Proyek: "stroke-chart-3",
  Task: "stroke-chart-4",
};

export function getScoreStroke(label: string) {
  return scoreStrokes[label] ?? "stroke-chart-1";
}

/** Jumlah di balik tiap persentase Ringkasan Capaian, dikunci dengan label dari API. */
export function getScoreCaptions(
  stats?: Pick<DashboardMetrics["stats"], "ikuWithData" | "totalProyek" | "proyekBerjalan" | "totalTask">,
): Record<string, string> {
  if (!stats) return {};
  return {
    "IKI JPT Capaian": `${stats.ikuWithData} indikator`,
    Proyek: `${stats.totalProyek} proyek, ${stats.proyekBerjalan}`,
    Task: `${stats.totalTask} selesai`,
  };
}
