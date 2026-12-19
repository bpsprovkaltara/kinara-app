/**
 * Modul: Komponen: status-badge.tsx
 * Tanggung jawab: Komponen UI reusable presentasi.
 */

import { cn } from "@/shared/utils/cn";
import { Badge } from "@/presentation/components/registry-ui/badge";

type StatusType =
  | "DRAFT"
  | "AKTIF"
  | "PENILAIAN"
  | "SELESAI"
  | "LOCKED"
  | "DIAJUKAN"
  | "DISETUJUI"
  | "REVISI"
  | "FINAL"
  | "BERJALAN"
  | "DIBATALKAN"
  | "TODO"
  | "IN_PROGRESS"
  | "REVIEW"
  | "REVIEWED"
  | "DONE"
  | "BLOCKED";

// Nada status -> kelas token registry. Teks sengaja `content-primary` untuk nada
// success/danger karena `text-success`/`text-destructive` di atas latar tint
// berkontras < 4.5:1 (celah registry); warning memakai `content-accent`.
const TONE = {
  neutral: "bg-muted text-content-secondary border-border-strong",
  success: "bg-success-bg text-content-primary border-success/30",
  warning: "bg-warning-bg text-content-accent border-warning/30",
  info: "bg-info-bg text-info border-info/30",
  danger: "bg-feedback-danger-bg text-content-primary border-destructive/30",
  brand: "bg-primary/10 text-content-brand border-primary/20",
} as const;

const statusConfig: Record<StatusType, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: TONE.neutral },
  AKTIF: { label: "Aktif", className: TONE.success },
  PENILAIAN: { label: "Penilaian", className: TONE.warning },
  SELESAI: { label: "Selesai", className: TONE.info },
  LOCKED: { label: "Locked", className: TONE.neutral },
  DIAJUKAN: { label: "Diajukan", className: TONE.brand },
  DISETUJUI: { label: "Disetujui", className: TONE.success },
  REVISI: { label: "Revisi", className: TONE.warning },
  FINAL: { label: "Final", className: TONE.info },
  BERJALAN: { label: "Berjalan", className: TONE.info },
  DIBATALKAN: { label: "Dibatalkan", className: TONE.danger },
  TODO: { label: "To-do", className: TONE.neutral },
  IN_PROGRESS: { label: "In Progress", className: TONE.info },
  REVIEW: { label: "Review", className: TONE.brand },
  REVIEWED: { label: "Sudah Direview", className: TONE.brand },
  DONE: { label: "Done", className: TONE.success },
  BLOCKED: { label: "Blocked", className: TONE.danger },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

/** Komponen: StatusBadge. */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status as StatusType] || {
    label: status,
    className: TONE.neutral,
  };

  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full text-[11px] font-medium px-2.5 py-0.5",
        config.className,
        className
      )}
    >
      {config.label}
    </Badge>
  );
}
