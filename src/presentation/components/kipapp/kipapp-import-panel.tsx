'use client';

/**
 * Modul: Panel Impor Satker 1-Klik KIPAPP.
 * Tanggung jawab: Memilih tahun/periode, menjalankan orkestrasi 3 scope berurutan
 * (`tim_matriks` → `proyek` → `rk_proyek`) setelah lolos Identity Guard, serta
 * menampilkan progres real-time, ringkasan jumlah, dan rincian galat per entri.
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/presentation/components/registry-ui/card';
import { Badge } from '@/presentation/components/registry-ui/badge';
import { Button } from '@/presentation/components/registry-ui/button';
import { Label } from '@/presentation/components/registry-ui/label';
import { usePeriodeList } from '@/presentation/hooks/use-periode';
import type { KipappIdentityGuardState } from '@/presentation/hooks/use-kipapp-identity-guard';
import {
  KIPAPP_SCOPE_LABELS,
  useKipappImportOrchestrator,
  type KipappImportStepState,
  type KipappImportStepStatus,
} from '@/presentation/hooks/use-kipapp-import-orchestrator';
import {
  KIPAPP_IMPORT_SCOPES,
  type KipappImportScope,
} from '@/shared/kipapp-bridge/protocol';
import {
  KipappUnregisteredPegawai,
  splitKipappErrorDetails,
} from '@/presentation/components/kipapp/kipapp-unregistered-pegawai';

const STEP_STATUS_META: Record<
  KipappImportStepStatus,
  { label: string; badgeClass: string }
> = {
  idle: {
    label: 'Menunggu',
    badgeClass: 'bg-muted text-content-secondary border-border-default',
  },
  fetching: {
    label: 'Mengambil dari KIPAPP...',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  importing: {
    label: 'Menyimpan ke Kinara...',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  ok: {
    label: 'Berhasil',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  partial: {
    label: 'Parsial',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  error: {
    label: 'Gagal',
    badgeClass: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800',
  },
  skipped: {
    label: 'Dilewati',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700',
  },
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

function StepRow({ step }: { step: KipappImportStepState }) {
  const meta = STEP_STATUS_META[step.status];
  const { unregistered, others } = splitKipappErrorDetails(step.errorDetails);

  return (
    <div className="space-y-2 rounded-lg border border-border-default bg-background p-3">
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
          <Badge variant="outline" className={meta.badgeClass}>
            {meta.label}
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

      <KipappUnregisteredPegawai messages={unregistered} />

      {others.length > 0 && (
        <div className="rounded-md border border-amber-200/80 bg-amber-50/50 p-2.5 text-xs dark:border-amber-900 dark:bg-amber-950/20">
          <p className="mb-1 font-medium text-amber-900 dark:text-amber-200">
            Rincian galat entri ({others.length}):
          </p>
          <ul className="space-y-1 text-amber-900/90 dark:text-amber-200/90">
            {others.map((detail, idx) => (
              <li key={idx}>
                <span className="font-mono">
                  #{detail.entryIndex + 1}
                  {detail.externalId ? ` (${detail.externalId})` : ''} [{detail.code}]
                </span>
                : {detail.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export interface KipappImportPanelProps {
  guard: KipappIdentityGuardState;
}

/** Panel kontrol 1-klik impor satker 3 scope berurutan dari KIPAPP. */
export function KipappImportPanel({ guard }: KipappImportPanelProps) {
  const { data: periodeRes } = usePeriodeList();
  const periodes = useMemo(() => periodeRes?.data ?? [], [periodeRes?.data]);

  const availableYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const set = new Set<number>([currentYear]);
    for (const p of periodes) {
      if (Number.isInteger(p.year)) set.add(p.year);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [periodes]);

  const activePeriodeYear = useMemo(
    () => periodes.find((p) => p.isActive)?.year ?? availableYears[0] ?? new Date().getFullYear(),
    [availableYears, periodes],
  );

  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedSingleScope, setSelectedSingleScope] = useState<KipappImportScope>('tim_matriks');
  const tahun = selectedYear ?? activePeriodeYear;

  const orchestrator = useKipappImportOrchestrator({ guard });

  const handleRunImport = () => {
    void orchestrator.runImport({ tahun });
  };

  const handleRunSingleScopeImport = () => {
    void orchestrator.runImport({ tahun, scopes: [selectedSingleScope] });
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base">Impor Satker 1-Klik dari KIPAPP</CardTitle>
          <CardDescription>
            Menjalankan rangkaian <code>tim_matriks</code> → <code>proyek</code> →{' '}
            <code>rk_proyek</code> secara otomatis untuk tahun terpilih setelah identitas sesi KIPAPP terverifikasi.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="kipapp-import-tahun">Tahun Periode</Label>
            <select
              id="kipapp-import-tahun"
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
            disabled={!guard.canProceed || orchestrator.isRunning}
          >
            {orchestrator.isRunning ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Download className="mr-2 h-4 w-4" aria-hidden />
            )}
            {orchestrator.isRunning ? 'Mengimpor dari KIPAPP...' : 'Impor dari KIPAPP'}
          </Button>
        </div>

        <details className="rounded-lg border border-border-default bg-muted/20 p-3">
          <summary className="cursor-pointer text-xs font-medium text-content-secondary hover:text-foreground">
            Opsi Lanjutan: Impor 1 Scope Spesifik via Ekstensi
          </summary>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="kipapp-single-scope">Scope Impor Ekstensi</Label>
              <select
                id="kipapp-single-scope"
                aria-label="Scope Impor Ekstensi"
                value={selectedSingleScope}
                onChange={(event) =>
                  setSelectedSingleScope(event.target.value as KipappImportScope)
                }
                disabled={orchestrator.isRunning}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {KIPAPP_IMPORT_SCOPES.map((scope) => (
                  <option key={scope} value={scope}>
                    {KIPAPP_SCOPE_LABELS[scope]} ({scope})
                  </option>
                ))}
              </select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRunSingleScopeImport}
              disabled={!guard.canProceed || orchestrator.isRunning}
            >
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Impor Scope Terpilih
            </Button>
          </div>
        </details>

        {!guard.canProceed && (
          <p className="text-xs text-content-secondary">
            Tombol Impor aktif setelah ekstensi terhubung dan akun KIPAPP terverifikasi oleh Identity Guard.
          </p>
        )}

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
            <StepRow key={step.scope} step={step} />
          ))}
        </div>

        {orchestrator.overallStatus !== 'idle' &&
          orchestrator.overallStatus !== 'running' &&
          orchestrator.overallStatus !== 'blocked' && (
            <div className="rounded-lg border border-border-default bg-muted/30 p-3 text-xs text-content-secondary">
              <span className="font-medium text-foreground">Total ringkasan impor: </span>
              {orchestrator.totals.inserted} baru, {orchestrator.totals.updated} diperbarui,{' '}
              {orchestrator.totals.skipped} dilewati, {orchestrator.totals.failed} gagal.
            </div>
          )}
      </CardContent>
    </Card>
  );
}
