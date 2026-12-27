'use client';

/**
 * Modul: Dialog Impor KIPAPP 1-Klik Kontekstual per Tim.
 * Tanggung jawab: Dipakai oleh Ketua Tim aktif (dan Kepala/Bagian Umum) dari halaman `/tim`
 * maupun `/proyek` untuk menjalankan `tim_matriks` → `proyek` → `rk_proyek` secara
 * terbatas pada satu tim bertaut `kipappTimId`, setelah lolos Identity Guard.
 */

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Download,
  Loader2,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/presentation/components/registry-ui/dialog';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import { Label } from '@/presentation/components/registry-ui/label';
import { usePeriodeList } from '@/presentation/hooks/use-periode';
import { useKipappIdentityGuard } from '@/presentation/hooks/use-kipapp-identity-guard';
import {
  useKipappImportOrchestrator,
  type KipappImportStepState,
  type KipappImportStepStatus,
} from '@/presentation/hooks/use-kipapp-import-orchestrator';
import { KipappConnectionCard } from '@/presentation/components/kipapp/kipapp-connection-card';
import { KipappIdentityGuardGate } from '@/presentation/components/kipapp/kipapp-identity-guard-gate';
import type { EligibleKipappTim } from '@/presentation/components/kipapp/kipapp-team-import-eligibility';
import {
  KipappUnregisteredPegawai,
  splitKipappErrorDetails,
} from '@/presentation/components/kipapp/kipapp-unregistered-pegawai';

const STEP_STATUS_LABEL: Record<KipappImportStepStatus, string> = {
  idle: 'Menunggu',
  fetching: 'Mengambil dari KIPAPP...',
  importing: 'Menyimpan ke Kinara...',
  ok: 'Berhasil',
  partial: 'Parsial',
  error: 'Gagal',
  skipped: 'Dilewati',
};

function StepIcon({ status }: { status: KipappImportStepStatus }) {
  if (status === 'fetching' || status === 'importing') {
    return <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden />;
  }
  if (status === 'ok') {
    return <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />;
  }
  if (status === 'partial') {
    return <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden />;
  }
  if (status === 'error') {
    return <XCircle className="h-4 w-4 text-red-600" aria-hidden />;
  }
  return <Circle className="h-4 w-4 text-content-secondary" aria-hidden />;
}

function StepSummaryRow({ step }: { step: KipappImportStepState }) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border-default bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StepIcon status={step.status} />
          <div>
            <p className="text-sm font-medium text-foreground">{step.label}</p>
            <p className="font-mono text-xs text-content-secondary">{step.scope}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {step.counters && (
            <span className="text-xs text-content-secondary">
              +{step.counters.inserted} baru · {step.counters.updated} diperbarui ·{' '}
              {step.counters.skipped} dilewati · {step.counters.failed} gagal
            </span>
          )}
          <Badge variant="outline" className="text-xs">
            {STEP_STATUS_LABEL[step.status]}
          </Badge>
        </div>
      </div>

      {step.warnings.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-6 text-xs text-content-secondary">
          {step.warnings.map((warning, idx) => (
            <li key={idx}>{warning}</li>
          ))}
        </ul>
      )}

      {step.errorMessage && (
        <p className="text-xs font-medium text-red-700 dark:text-red-300" role="alert">
          {step.errorMessage}
        </p>
      )}

      <KipappUnregisteredPegawai messages={splitKipappErrorDetails(step.errorDetails).unregistered} />
    </div>
  );
}

export interface KipappTeamImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Daftar tim bertaut KIPAPP yang diizinkan untuk diimpor (1 tim dari `/tim`, atau >=1 tim dari `/proyek`). */
  teams: EligibleKipappTim[];
  defaultYear?: number;
}

/** Dialog impor KIPAPP 1-klik yang dibatasi ke satu tim aktif bertaut `kipappTimId`. */
export function KipappTeamImportDialog({
  open,
  onOpenChange,
  teams,
  defaultYear,
}: KipappTeamImportDialogProps) {
  const { data: periodeRes } = usePeriodeList();
  const periodes = useMemo(() => periodeRes?.data ?? [], [periodeRes?.data]);

  const availableYears = useMemo(() => {
    const fallbackYear = defaultYear ?? new Date().getFullYear();
    const set = new Set<number>([fallbackYear]);
    for (const p of periodes) {
      if (Number.isInteger(p.year)) set.add(p.year);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [defaultYear, periodes]);

  const activePeriodeYear = useMemo(
    () =>
      defaultYear ??
      periodes.find((p) => p.isActive)?.year ??
      availableYears[0] ??
      new Date().getFullYear(),
    [availableYears, defaultYear, periodes],
  );

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedTimId, setSelectedTimId] = useState<string | null>(null);

  const tahun = selectedYear ?? activePeriodeYear;
  const activeTim = useMemo(
    () => teams.find((t) => t.id === selectedTimId) ?? teams[0] ?? null,
    [selectedTimId, teams],
  );

  const guard = useKipappIdentityGuard();
  const orchestrator = useKipappImportOrchestrator({ guard });

  const handleRunImport = () => {
    if (!activeTim) return;
    void orchestrator.runImport({
      tahun,
      timId: activeTim.id,
      timkerjaid: activeTim.kipappTimId,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Impor dari KIPAPP</DialogTitle>
          <DialogDescription>
            Menjalankan rangkaian <code>tim_matriks</code> → <code>proyek</code> →{' '}
            <code>rk_proyek</code> khusus untuk tim terpilih setelah identitas sesi KIPAPP terverifikasi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {guard.connection.status !== 'connected' ? (
            <KipappConnectionCard guard={guard} />
          ) : (
            <KipappIdentityGuardGate guard={guard} />
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {teams.length > 1 ? (
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="kipapp-team-import-tim">Tim Tujuan</Label>
                <select
                  id="kipapp-team-import-tim"
                  aria-label="Tim Tujuan"
                  value={activeTim?.id ?? ''}
                  onChange={(event) => setSelectedTimId(event.target.value)}
                  disabled={orchestrator.isRunning}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {teams.map((tim) => (
                    <option key={tim.id} value={tim.id}>
                      {tim.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : activeTim ? (
              <div className="flex-1 space-y-1">
                <p className="text-xs font-medium text-content-secondary">Tim Tujuan</p>
                <p className="text-sm font-semibold text-foreground">{activeTim.name}</p>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="kipapp-team-import-tahun">Tahun Periode</Label>
              <select
                id="kipapp-team-import-tahun"
                aria-label="Tahun Periode"
                value={String(tahun)}
                onChange={(event) => setSelectedYear(Number(event.target.value))}
                disabled={orchestrator.isRunning}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {availableYears.map((year) => (
                  <option key={year} value={String(year)}>
                    Tahun {year}
                  </option>
                ))}
              </select>
            </div>

            <Button
              type="button"
              onClick={handleRunImport}
              disabled={!activeTim || !guard.canProceed || orchestrator.isRunning}
            >
              {orchestrator.isRunning ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Download className="mr-2 h-4 w-4" aria-hidden />
              )}
              {orchestrator.isRunning ? 'Mengimpor...' : 'Impor dari KIPAPP'}
            </Button>
          </div>

          {orchestrator.overallStatus === 'blocked' && orchestrator.blockReason && (
            <div
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/70 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/25 dark:text-red-200"
              role="alert"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{orchestrator.blockReason}</span>
            </div>
          )}

          <div className="space-y-2">
            {orchestrator.steps.map((step) => (
              <StepSummaryRow key={step.scope} step={step} />
            ))}
          </div>

          {orchestrator.overallStatus !== 'idle' &&
            orchestrator.overallStatus !== 'running' &&
            orchestrator.overallStatus !== 'blocked' && (
              <div className="rounded-lg border border-border-default bg-muted/30 p-3 text-xs text-content-secondary">
                <span className="font-medium text-foreground">Ringkasan impor tim: </span>
                {orchestrator.totals.inserted} baru, {orchestrator.totals.updated} diperbarui,{' '}
                {orchestrator.totals.skipped} dilewati, {orchestrator.totals.failed} gagal.
              </div>
            )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
