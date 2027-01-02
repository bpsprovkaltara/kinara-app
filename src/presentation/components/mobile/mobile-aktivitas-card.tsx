/**
 * Modul: Komponen: mobile-aktivitas-card.tsx
 * Tanggung jawab: Kartu ringkas satu aktivitas untuk daftar di aplikasi mobile.
 * Bukti dukung dan tanda siap kirim ada di sini; status hanya baca. Kirim dilakukan dari komputer.
 */

import { Paperclip } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
import { Card } from "@/presentation/components/registry-ui/card";
import { KIPAPP_STATUS_LABEL, type KipappDeliverySummary } from "@/core/services/kipapp-kirim";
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
  pegawaiId?: string | null;
  rkAnggota?: { name: string } | null;
  kegiatan?: { name: string } | null;
  tautanRkSkp?: Array<{ rkSkp: { nama: string } }>;
  kipappDelivery?: KipappDeliverySummary | null;
}

/** Aktivitas yang sudah selesai atau sudah direview tidak lagi punya tenggat yang relevan. */
const STATUS_TANPA_TENGGAT = new Set(["DONE", "REVIEWED"]);

const DUE_TONE_CLASS: Record<DueTone, string> = {
  neutral: "text-content-secondary",
  warning: "text-content-accent",
  danger: "text-feedback-danger",
};

export function MobileAktivitasCard({
  item,
  today,
  onOpenBukti,
  onSiapKirim,
  isSiapKirimPending = false,
}: {
  item: MobileAktivitasItem;
  today: Date | null;
  onOpenBukti: (item: MobileAktivitasItem) => void;
  onSiapKirim?: (siapKirim: boolean) => void;
  isSiapKirimPending?: boolean;
}) {
  const due = today && !STATUS_TANPA_TENGGAT.has(item.status) ? dueLabel(item.dueDate, today) : null;
  const konteks =
    item.statusTautan === "BELUM_TERTAUT"
      ? "Belum tertaut ke RK"
      : item.tautanRkSkp?.[0]?.rkSkp.nama ?? item.kegiatan?.name ?? item.rkAnggota?.name ?? null;

  const delivery = item.kipappDelivery;
  const bisaMenandai =
    onSiapKirim && delivery?.bisaDitandai && (delivery.status === null || delivery.status === "belum_dikirim");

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
      {delivery?.status ? (
        <p className="text-xs text-content-secondary">KIPAPP: {KIPAPP_STATUS_LABEL[delivery.status]}</p>
      ) : null}
      {bisaMenandai ? (
        <label className="flex min-h-11 items-center gap-2.5 text-sm text-content-primary">
          <Checkbox
            checked={delivery.siapKirim}
            disabled={isSiapKirimPending}
            aria-label={`Siap kirim ${item.name}`}
            onCheckedChange={(checked) => onSiapKirim(checked === true)}
          />
          Siap kirim ke KIPAPP dari komputer
        </label>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        aria-label={`Bukti dukung ${item.name}`}
        onClick={() => onOpenBukti(item)}
      >
        <Paperclip className="size-4" aria-hidden="true" />
        Bukti dukung
      </Button>
    </Card>
  );
}
