/**
 * Modul: Komponen: lampiran-status-badge.tsx
 * Tanggung jawab: Label status satu bukti dukung, dipakai drawer web dan panel `/m`.
 */

import { Badge } from "@/presentation/components/registry-ui/badge";
import type { LampiranStatus } from "@/presentation/hooks/use-aktivitas";
import { cn } from "@/shared/utils/cn";

const LAMPIRAN_STATUS_LABEL: Record<LampiranStatus, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

const LAMPIRAN_STATUS_CLASS: Record<LampiranStatus, string> = {
  PENDING: "bg-warning-bg text-content-accent border-warning/30",
  APPROVED: "bg-success-bg text-success border-success/30",
  REJECTED: "bg-destructive/10 text-destructive border-destructive/30",
};

export function LampiranStatusBadge({ status }: { status: LampiranStatus }) {
  return (
    <Badge variant="outline" className={cn("shrink-0 text-[10px]", LAMPIRAN_STATUS_CLASS[status])}>
      {LAMPIRAN_STATUS_LABEL[status]}
    </Badge>
  );
}
