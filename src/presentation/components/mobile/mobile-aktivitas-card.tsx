/**
 * Modul: Komponen: mobile-aktivitas-card.tsx
 * Tanggung jawab: Kartu ringkas satu aktivitas untuk daftar di aplikasi mobile.
 * Hanya baca pada fase 1; ubah status dan bukti dukung menyusul.
 */

import { Card } from "@/presentation/components/registry-ui/card";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { cn } from "@/shared/utils/cn";
import { dueLabel, type DueTone } from "@/shared/utils/pwa";

/** Bagian DTO daftar aktivitas (GET /api/v1/aktivitas) yang dipakai kartu mobile. */
export interface MobileAktivitasItem {
  id: string;
  code: string;
  name: string;
  status: string;
  dueDate?: string | null;
  statusTautan?: string;
  rkAnggota?: { name: string } | null;
  kegiatan?: { name: string } | null;
}

/** Aktivitas yang sudah selesai atau sudah direview tidak lagi punya tenggat yang relevan. */
const STATUS_TANPA_TENGGAT = new Set(["DONE", "REVIEWED"]);

const DUE_TONE_CLASS: Record<DueTone, string> = {
  neutral: "text-content-secondary",
  warning: "text-content-accent",
  danger: "text-feedback-danger",
};

export function MobileAktivitasCard({ item, today }: { item: MobileAktivitasItem; today: Date | null }) {
  const due = today && !STATUS_TANPA_TENGGAT.has(item.status) ? dueLabel(item.dueDate, today) : null;
  const konteks =
    item.statusTautan === "BELUM_TERTAUT"
      ? "Belum tertaut ke RK"
      : item.kegiatan?.name ?? item.rkAnggota?.name ?? null;

  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium leading-snug text-content-primary">{item.name}</p>
        <StatusBadge status={item.status} className="shrink-0" />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-mono text-content-secondary">{item.code}</span>
        {konteks ? <span className="text-content-secondary">{konteks}</span> : null}
        {due ? <span className={cn("font-medium", DUE_TONE_CLASS[due.tone])}>{due.text}</span> : null}
      </div>
    </Card>
  );
}
