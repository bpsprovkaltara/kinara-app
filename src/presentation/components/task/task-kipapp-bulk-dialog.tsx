'use client';

/**
 * Modul: Dialog progres & ringkasan Kirim massal Pelaksanaan ke KIPAPP (Spec #143, Ticket #149).
 * Tanggung jawab: Menampilkan progres real-time (`Mengirim X dari Y pelaksanaan...`),
 * tombol Batalkan selama berjalan, ringkasan berhasil/gagal/dibatalkan, daftar item gagal
 * beserta alasan ringkas, dan tombol "Ulangi yang gagal" untuk retry parsial tanpa duplikasi.
 */

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/presentation/components/registry-ui/dialog';
import { Button } from '@/presentation/components/registry-ui/button';
import { Progress } from '@/presentation/components/registry-ui/progress';
import type {
  BulkKipappKirimResult,
  BulkKipappKirimStatus,
  KipappBulkProgress,
} from '@/presentation/hooks/use-kipapp-kirim-bulk';

export interface TaskKipappBulkDialogProps {
  open: boolean;
  phase: BulkKipappKirimStatus;
  isCancelling: boolean;
  progress: KipappBulkProgress;
  result: BulkKipappKirimResult | null;
  onCancel: () => void;
  onRetryFailed: () => void;
  onClose: () => void;
}

export function TaskKipappBulkDialog({
  open,
  phase,
  isCancelling,
  progress,
  result,
  onCancel,
  onRetryFailed,
  onClose,
}: TaskKipappBulkDialogProps) {
  const isRunning = phase === 'running';
  const total = result?.total ?? progress.total;
  const completedCount =
    phase === 'running'
      ? progress.succeededCount + progress.failedCount
      : (result?.succeededItems.length ?? 0) + (result?.failedItems.length ?? 0);
  const progressPercent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const failedItems = result?.failedItems ?? [];
  const succeededCount = result?.succeededItems.length ?? progress.succeededCount;
  const cancelledCount = result?.cancelledCount ?? progress.cancelledCount;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isRunning) {
          onClose();
        }
      }}
    >
      <DialogContent
        showCloseButton={!isRunning}
        onEscapeKeyDown={(e) => {
          if (isRunning) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (isRunning) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Kirim Pelaksanaan ke KIPAPP</DialogTitle>
          <DialogDescription>
            {phase === 'running' &&
              'Aktivitas dan segmen triwulan dikirim secara berurutan. Resi tiap segmen disimpan segera setelah berhasil.'}
            {phase === 'completed' && 'Seluruh pelaksanaan pada antrean telah terkirim ke KIPAPP.'}
            {phase === 'partial' &&
              'Sebagian pelaksanaan gagal dikirim. Resi item yang sudah berhasil tetap tersimpan.'}
            {phase === 'cancelled' &&
              'Antrean dihentikan. Item yang sudah berhasil dikirim tetap berstatus Terkirim.'}
            {phase === 'blocked' &&
              'Pengiriman massal diblokir oleh verifikasi identitas sesi KIPAPP.'}
          </DialogDescription>
        </DialogHeader>

        {phase === 'running' && (
          <div className="space-y-3 py-1" role="status" aria-live="polite">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
              <span>
                {progress.currentIndex > 0
                  ? `Mengirim ${progress.currentIndex} dari ${progress.total} pelaksanaan...`
                  : `Memverifikasi sesi KIPAPP (${progress.total} pelaksanaan)...`}
              </span>
            </div>

            {progress.currentItem && (
              <p className="truncate text-xs text-muted-foreground">
                Sedang diproses: {progress.currentItem.name}
              </p>
            )}

            <Progress value={progressPercent} />

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Berhasil: {progress.succeededCount}</span>
              <span>Gagal: {progress.failedCount}</span>
              <span>{progressPercent}%</span>
            </div>
          </div>
        )}

        {phase === 'completed' && (
          <div
            className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-sm dark:border-emerald-900 dark:bg-emerald-950/25"
            role="status"
          >
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden
            />
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                {succeededCount} pelaksanaan berhasil dikirim ke KIPAPP.
              </p>
              <p className="text-xs text-muted-foreground">
                Status seluruh aktivitas yang dikirim diperbarui menjadi Terkirim.
              </p>
            </div>
          </div>
        )}

        {(phase === 'partial' || phase === 'cancelled') && (
          <div className="space-y-3 py-1">
            <div
              className={`flex items-start gap-3 rounded-lg border p-3.5 text-sm ${
                phase === 'cancelled'
                  ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/25'
                  : 'border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/25'
              }`}
              role="status"
            >
              {phase === 'cancelled' ? (
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden
                />
              ) : (
                <XCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400"
                  aria-hidden
                />
              )}
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  {phase === 'cancelled'
                    ? 'Pengiriman massal dibatalkan.'
                    : `${succeededCount} berhasil, ${failedItems.length} gagal dikirim.`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {phase === 'cancelled'
                    ? `${succeededCount} berhasil terkirim, ${cancelledCount} tersisa tidak dikirim${
                        failedItems.length > 0 ? `, ${failedItems.length} gagal` : ''
                      }.`
                    : 'Anda dapat mengulangi item yang gagal tanpa menggandakan item atau segmen yang sudah Terkirim.'}
                </p>
              </div>
            </div>

            {failedItems.length > 0 && (
              <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Daftar gagal ({failedItems.length})
                </p>
                <ul className="space-y-2">
                  {failedItems.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-md bg-muted/40 px-2.5 py-2 text-xs"
                    >
                      <p className="font-medium text-foreground">{item.name}</p>
                      <p className="mt-0.5 text-destructive">{item.reason}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {phase === 'blocked' && (
          <div
            className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-sm dark:border-red-900 dark:bg-red-950/25"
            role="alert"
          >
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400"
              aria-hidden
            />
            <div className="space-y-1">
              <p className="font-medium text-red-900 dark:text-red-200">
                Tidak dapat memulai pengiriman massal
              </p>
              <p className="text-xs text-red-800/90 dark:text-red-300/90">
                {result?.guardMessage ??
                  'Pastikan ekstensi KIPAPP terhubung dan akun KIPAPP aktif sesuai dengan akun Kinara Anda.'}
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          {isRunning ? (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isCancelling}
            >
              {isCancelling ? 'Membatalkan...' : 'Batalkan'}
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={onClose}>
                Tutup
              </Button>
              {failedItems.length > 0 && (
                <Button type="button" onClick={onRetryFailed}>
                  <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden />
                  Ulangi yang gagal
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
