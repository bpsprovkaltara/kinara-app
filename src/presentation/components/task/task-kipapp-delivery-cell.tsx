'use client';

/**
 * Modul: Sel status & tombol Kirim Pelaksanaan KIPAPP di tabel /task (Spec #143).
 * Tanggung jawab: Menampilkan badge bahasa Indonesia (Belum dikirim, Terkirim,
 * Perlu kirim ulang), peringatan bukti dukung lokal, dan tombol Kirim hanya
 * untuk aktivitas milik sendiri yang layak.
 */

import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Send } from 'lucide-react';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/presentation/components/registry-ui/tooltip';
import type { KipappDeliveryStatus, KipappDeliverySummary } from '@/core/services/kipapp-kirim';

const STATUS_META: Record<
  KipappDeliveryStatus,
  { label: string; className: string }
> = {
  belum_dikirim: {
    label: 'Belum dikirim',
    className:
      'border-slate-200 bg-slate-100/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200',
  },
  terkirim: {
    label: 'Terkirim',
    className:
      'border-emerald-200 bg-emerald-100/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
  },
  perlu_kirim_ulang: {
    label: 'Perlu kirim ulang',
    className:
      'border-amber-200 bg-amber-100/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  },
};

export interface TaskKipappDeliveryCellProps {
  taskId: string;
  taskName: string;
  delivery?: KipappDeliverySummary | null;
  onKirim?: (taskId: string) => void;
  isSending?: boolean;
  disabled?: boolean;
}

export function TaskKipappDeliveryCell({
  taskId,
  taskName,
  delivery,
  onKirim,
  isSending = false,
  disabled = false,
}: TaskKipappDeliveryCellProps) {
  if (!delivery || !delivery.eligible || !delivery.status) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  const meta = STATUS_META[delivery.status];
  const showKirimButton =
    !!onKirim && (delivery.status === 'belum_dikirim' || delivery.status === 'perlu_kirim_ulang');

  const kirimLabel = delivery.status === 'perlu_kirim_ulang' ? 'Kirim ulang' : 'Kirim';

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex items-center gap-1.5 flex-wrap">
        <Badge variant="outline" className={`rounded-full text-[11px] ${meta.className}`}>
          {delivery.status === 'terkirim' && <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden />}
          {delivery.status === 'perlu_kirim_ulang' && (
            <RefreshCw className="mr-1 h-3 w-3" aria-hidden />
          )}
          <span>{meta.label}</span>
        </Badge>

        {showKirimButton && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-xs"
            disabled={isSending || disabled}
            aria-label={`${kirimLabel} ${taskName} ke KIPAPP`}
            onClick={() => onKirim(taskId)}
          >
            {isSending ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" aria-hidden />
            ) : (
              <Send className="mr-1 h-3 w-3" aria-hidden />
            )}
            <span>{kirimLabel}</span>
          </Button>
        )}
      </div>

      {delivery.hasLocalOnlyEvidence && (
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-900 dark:text-amber-300">
                <AlertTriangle className="h-3 w-3 flex-shrink-0" aria-hidden />
                <span>Bukti lokal</span>
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs">
              Bukti dukung hanya berupa berkas internal Kinara. Penilai KIPAPP memerlukan akses Kinara untuk membukanya.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  );
}
