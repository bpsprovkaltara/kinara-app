'use client';

/**
 * Modul: Sel status & tombol Kirim Pelaksanaan KIPAPP di tabel /task (spec #223).
 * Tanggung jawab: Menampilkan status kirim, peringatan bukti dukung, tanda siap kirim,
 * serta tombol Kirim dan Isian untuk aktivitas milik sendiri.
 */

import { AlertTriangle, CheckCircle2, CircleHelp, RefreshCw, Send, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/presentation/components/registry-ui/tooltip';
import { KIPAPP_STATUS_LABEL, type KipappDeliveryStatus, type KipappDeliverySummary } from '@/core/services/kipapp-kirim';

const STATUS_CLASS: Record<KipappDeliveryStatus, string> = {
  belum_dikirim:
    'border-slate-200 bg-slate-100/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200',
  terkirim:
    'border-emerald-200 bg-emerald-100/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
  perlu_kirim_ulang:
    'border-amber-200 bg-amber-100/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  perlu_dicek:
    'border-amber-200 bg-amber-100/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
};

const KIRIM_LABEL: Record<Exclude<KipappDeliveryStatus, 'terkirim'>, string> = {
  belum_dikirim: 'Kirim',
  perlu_kirim_ulang: 'Kirim ulang',
  perlu_dicek: 'Periksa',
};

function EvidenceWarning({ label, children }: { label: string; children: string }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[11px] text-amber-900 dark:text-amber-300"
          >
            <AlertTriangle className="h-3 w-3 flex-shrink-0" aria-hidden />
            <span>{label}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs">{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export interface TaskKipappDeliveryCellProps {
  taskId: string;
  taskName: string;
  delivery?: KipappDeliverySummary | null;
  onKirim?: (taskId: string) => void;
  /** Tandai siap kirim dengan satu klik. */
  onSiapKirim?: (taskId: string) => void;
  /** Buka isian kirim: RK di SKP, capaian, progres, dan tanda siap kirim. */
  onIsian?: (taskId: string) => void;
  disabled?: boolean;
}

export function TaskKipappDeliveryCell({
  taskId,
  taskName,
  delivery,
  onKirim,
  onSiapKirim,
  onIsian,
  disabled = false,
}: TaskKipappDeliveryCellProps) {
  if (!delivery || (!delivery.status && !delivery.bisaDitandai)) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }
  const { status } = delivery;
  const kirimLabel = !status ? 'Kirim' : status !== 'terkirim' ? KIRIM_LABEL[status] : null;

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {status && (
          <Badge variant="outline" className={`rounded-full text-[11px] ${STATUS_CLASS[status]}`}>
            {status === 'terkirim' && <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden />}
            {status === 'perlu_kirim_ulang' && <RefreshCw className="mr-1 h-3 w-3" aria-hidden />}
            {status === 'perlu_dicek' && <CircleHelp className="mr-1 h-3 w-3" aria-hidden />}
            <span>{KIPAPP_STATUS_LABEL[status]}</span>
          </Badge>
        )}

        {!status && !onKirim && onSiapKirim && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-xs"
            disabled={disabled}
            aria-label={`Tandai ${taskName} siap kirim`}
            onClick={() => onSiapKirim(taskId)}
          >
            Siap kirim
          </Button>
        )}

        {onKirim && kirimLabel && (!status || delivery.eligible) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-xs"
            disabled={disabled}
            aria-label={`${kirimLabel} ${taskName} ke KIPAPP`}
            onClick={() => onKirim(taskId)}
          >
            <Send className="mr-1 h-3 w-3" aria-hidden />
            <span>{kirimLabel}</span>
          </Button>
        )}

        {onIsian && delivery.bisaDitandai && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            disabled={disabled}
            aria-label={`Isian kirim ${taskName}`}
            title="Isian kirim"
            onClick={() => onIsian(taskId)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          </Button>
        )}
      </div>

      {status && delivery.ineligibilityReason && (
        <p className="max-w-56 text-[11px] text-content-secondary">{delivery.ineligibilityReason}</p>
      )}
      {status === 'terkirim' && (
        <p className="max-w-56 text-[11px] text-content-secondary">
          {delivery.dikirimDinilai
            ? 'Sudah dikirim untuk dinilai.'
            : 'Tersimpan di KIPAPP, belum dikirim untuk dinilai.'}
        </p>
      )}
      {status && delivery.hasUncheckedEvidence && (
        <EvidenceWarning label="Bukti belum diperiksa">
          Bukti dukung ini belum diperiksa ketua. Anda tetap bisa mengirimnya.
        </EvidenceWarning>
      )}
      {status && delivery.hasLocalOnlyEvidence && (
        <EvidenceWarning label="Bukti lokal">
          Bukti dukung hanya berupa berkas internal Kinara. Penilai KIPAPP memerlukan akses Kinara untuk membukanya.
        </EvidenceWarning>
      )}
    </div>
  );
}
