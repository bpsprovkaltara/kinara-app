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

const statusConfig: Record<StatusType, { label: string; className: string }> = {
  DRAFT: {
    label: "Draft",
    className: "bg-navy-100 text-navy-700 border-navy-200",
  },
  AKTIF: {
    label: "Aktif",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  PENILAIAN: {
    label: "Penilaian",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  SELESAI: {
    label: "Selesai",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  LOCKED: {
    label: "Locked",
    className: "bg-gray-100 text-gray-700 border-gray-200",
  },
  DIAJUKAN: {
    label: "Diajukan",
    className: "bg-purple-50 text-purple-700 border-purple-200",
  },
  DISETUJUI: {
    label: "Disetujui",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  REVISI: {
    label: "Revisi",
    className: "bg-orange-50 text-orange-700 border-orange-200",
  },
  FINAL: {
    label: "Final",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  BERJALAN: {
    label: "Berjalan",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  DIBATALKAN: {
    label: "Dibatalkan",
    className: "bg-red-50 text-red-700 border-red-200",
  },
  TODO: {
    label: "To-do",
    className: "bg-gray-100 text-gray-600 border-transparent",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "bg-blue-100 text-blue-700 border-transparent",
  },
  REVIEW: {
    label: "Review",
    className: "bg-violet-50 text-violet-700 border-violet-200",
  },
  REVIEWED: {
    label: "Sudah Direview",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  DONE: {
    label: "Done",
    className: "bg-emerald-100 text-emerald-700 border-transparent",
  },
  BLOCKED: {
    label: "Blocked",
    className: "bg-red-50 text-red-700 border-red-200",
  },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

/** Komponen: StatusBadge. */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status as StatusType] || {
    label: status,
    className: "bg-gray-100 text-gray-700 border-gray-200",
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
