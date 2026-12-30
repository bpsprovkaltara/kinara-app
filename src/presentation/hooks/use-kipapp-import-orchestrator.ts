'use client';

/**
 * Modul: Hook orkestrasi impor KIPAPP 1-klik (3 scope berurutan).
 * Tanggung jawab: Menjalankan `tim_matriks` → `proyek` → `rk_proyek` secara berurutan
 * setelah lolos Identity Guard (`assertCanProceed()`), mencatat progres & ringkasan
 * per scope, berhenti seketika saat `ERROR`, melaporkan `PARTIAL` secara transparan,
 * serta menyegarkan daftar riwayat batch. Dirancang reusable untuk halaman KEPALA/Bagian Umum
 * maupun impor kontekstual Ketua Tim.
 */

import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import {
  useKipappIdentityGuard,
  type KipappIdentityGuardState,
} from '@/presentation/hooks/use-kipapp-identity-guard';
import {
  kipappIntegrationKeys,
  postKipappImport,
  type KipappEntryErrorDetail,
  type KipappImportCounters,
} from '@/presentation/hooks/use-kipapp-integration';
import {
  KIPAPP_IMPORT_SCOPES,
  type KipappImportScope,
} from '@/shared/kipapp-bridge/protocol';

export const KIPAPP_SCOPE_LABELS: Record<KipappImportScope, string> = {
  tim_matriks: 'Tim & Matriks Anggota',
  proyek: 'Proyek Tim',
  rk_proyek: 'RK Proyek Anggota',
};

export type KipappImportStepStatus =
  | 'idle'
  | 'fetching'
  | 'importing'
  | 'ok'
  | 'partial'
  | 'error'
  | 'skipped';

export type KipappImportOverallStatus =
  | 'idle'
  | 'running'
  | 'ok'
  | 'partial'
  | 'error'
  | 'blocked';

export interface KipappImportStepState {
  scope: KipappImportScope;
  label: string;
  status: KipappImportStepStatus;
  counters: KipappImportCounters | null;
  errorMessage: string | null;
  errorDetails: KipappEntryErrorDetail[];
  batchId: string | null;
  rawPayloadId: string | null;
  warnings: string[];
}

export interface RunKipappImportParams {
  tahun: number;
  timId?: string;
  timkerjaid?: string;
  periodeid?: number | string;
  scopes?: readonly KipappImportScope[];
}

export interface UseKipappImportOrchestratorOptions {
  /** Reuse instance Identity Guard yang sudah ada agar tidak menggandakan polling PING/profil. */
  guard?: KipappIdentityGuardState;
  /** Callback opsional saat rangkaian impor selesai (sukses, partial, atau error). */
  onCompleted?: () => void;
}

export interface KipappImportOrchestratorState {
  guard: KipappIdentityGuardState;
  steps: KipappImportStepState[];
  overallStatus: KipappImportOverallStatus;
  currentScope: KipappImportScope | null;
  blockReason: string | null;
  isRunning: boolean;
  totals: KipappImportCounters;
  runImport: (params: RunKipappImportParams) => Promise<KipappImportOverallStatus>;
  reset: () => void;
}

function createInitialSteps(
  scopes: readonly KipappImportScope[] = KIPAPP_IMPORT_SCOPES,
): KipappImportStepState[] {
  return scopes.map((scope) => ({
    scope,
    label: KIPAPP_SCOPE_LABELS[scope],
    status: 'idle',
    counters: null,
    errorMessage: null,
    errorDetails: [],
    batchId: null,
    rawPayloadId: null,
    warnings: [],
  }));
}

function sumCounters(steps: KipappImportStepState[]): KipappImportCounters {
  return steps.reduce<KipappImportCounters>(
    (acc, step) => {
      if (!step.counters) return acc;
      acc.inserted += step.counters.inserted;
      acc.updated += step.counters.updated;
      acc.skipped += step.counters.skipped;
      acc.failed += step.counters.failed;
      return acc;
    },
    { inserted: 0, updated: 0, skipped: 0, failed: 0 },
  );
}

/** Hook orkestrasi 1-klik impor 3 scope KIPAPP (`tim_matriks` → `proyek` → `rk_proyek`). */
export function useKipappImportOrchestrator(
  options: UseKipappImportOrchestratorOptions = {},
): KipappImportOrchestratorState {
  const { bridge } = useKipappBridgeContext();
  const queryClient = useQueryClient();
  // Selalu panggil hook internal agar urutan hooks React konsisten; gunakan `options.guard` bila diberikan.
  const internalGuard = useKipappIdentityGuard();
  const guard = options.guard ?? internalGuard;
  const onCompleted = options.onCompleted;

  const [steps, setSteps] = useState<KipappImportStepState[]>(() => createInitialSteps());
  const [overallStatus, setOverallStatus] = useState<KipappImportOverallStatus>('idle');
  const [currentScope, setCurrentScope] = useState<KipappImportScope | null>(null);
  const [blockReason, setBlockReason] = useState<string | null>(null);

  const updateStep = useCallback(
    (scope: KipappImportScope, patch: Partial<KipappImportStepState>) => {
      setSteps((prev) =>
        prev.map((step) => (step.scope === scope ? { ...step, ...patch } : step)),
      );
    },
    [],
  );

  const markRemainingSkipped = useCallback((remainingScopes: readonly KipappImportScope[]) => {
    if (remainingScopes.length === 0) return;
    const remainingSet = new Set(remainingScopes);
    setSteps((prev) =>
      prev.map((step) =>
        remainingSet.has(step.scope) ? { ...step, status: 'skipped' } : step,
      ),
    );
  }, []);

  const runImport = useCallback(
    async (params: RunKipappImportParams): Promise<KipappImportOverallStatus> => {
      const targetScopes = params.scopes ?? KIPAPP_IMPORT_SCOPES;
      setBlockReason(null);

      // Gerbang wajib: tolak berjalan apabila Identity Guard tidak lolos.
      const guardCheck = await guard.assertCanProceed();
      if (!guardCheck.ok) {
        setOverallStatus('blocked');
        setBlockReason(guardCheck.message);
        setCurrentScope(null);
        return 'blocked';
      }

      setSteps(createInitialSteps(targetScopes));
      setOverallStatus('running');

      let hasPartial = false;
      let finalStatus: KipappImportOverallStatus = 'ok';

      try {
        for (let i = 0; i < targetScopes.length; i += 1) {
          const scope = targetScopes[i];
          const remaining = targetScopes.slice(i + 1);
          setCurrentScope(scope);
          updateStep(scope, { status: 'fetching', errorMessage: null, errorDetails: [] });

          const fetchResult = await bridge.fetchImportScope({
            scope,
            tahun: params.tahun,
            ...(params.timkerjaid ? { timkerjaid: params.timkerjaid } : {}),
            ...(params.periodeid !== undefined ? { periodeid: params.periodeid } : {}),
          });

          if (!fetchResult.ok) {
            updateStep(scope, {
              status: 'error',
              errorMessage: fetchResult.error.message,
            });
            // Sesi bisa habis di tengah impor; periksa ulang supaya tombol login langsung muncul.
            if (fetchResult.error.code === 'UNAUTHENTICATED_KIPAPP') void guard.verifyIdentity();
            markRemainingSkipped(remaining);
            finalStatus = 'error';
            setOverallStatus('error');
            return 'error';
          }

          if (fetchResult.data.payload.length === 0) {
            updateStep(scope, {
              status: 'ok',
              counters: { inserted: 0, updated: 0, skipped: 0, failed: 0 },
              warnings: ['Tidak ada entri dari KIPAPP untuk scope ini pada periode terpilih.'],
            });
            continue;
          }

          updateStep(scope, { status: 'importing' });

          try {
            const importResult = await postKipappImport({
              scope,
              source: 'extension',
              payload: fetchResult.data.payload,
              externalKey: fetchResult.data.externalKey,
              ...(params.timId ? { timId: params.timId } : {}),
            });

            if (importResult.status === 'ERROR') {
              updateStep(scope, {
                status: 'error',
                counters: importResult.counters,
                errorMessage:
                  importResult.errorMessage ?? `Impor scope ${scope} gagal total.`,
                errorDetails: importResult.errorDetails ?? [],
                batchId: importResult.batchId,
                rawPayloadId: importResult.rawPayloadId,
                warnings: importResult.warnings ?? [],
              });
              markRemainingSkipped(remaining);
              finalStatus = 'error';
              setOverallStatus('error');
              return 'error';
            }

            if (importResult.status === 'PARTIAL') {
              hasPartial = true;
              updateStep(scope, {
                status: 'partial',
                counters: importResult.counters,
                errorMessage: importResult.errorMessage ?? null,
                errorDetails: importResult.errorDetails ?? [],
                batchId: importResult.batchId,
                rawPayloadId: importResult.rawPayloadId,
                warnings: importResult.warnings ?? [],
              });
              continue;
            }

            updateStep(scope, {
              status: 'ok',
              counters: importResult.counters,
              errorMessage: null,
              errorDetails: [],
              batchId: importResult.batchId,
              rawPayloadId: importResult.rawPayloadId,
              warnings: importResult.warnings ?? [],
            });
          } catch (err) {
            const message =
              err instanceof Error && err.message
                ? err.message
                : `Gagal mengirim payload scope ${scope} ke Kinara.`;
            updateStep(scope, {
              status: 'error',
              errorMessage: message,
            });
            markRemainingSkipped(remaining);
            finalStatus = 'error';
            setOverallStatus('error');
            return 'error';
          }
        }

        finalStatus = hasPartial ? 'partial' : 'ok';
        setOverallStatus(finalStatus);
        return finalStatus;
      } finally {
        setCurrentScope(null);
        void queryClient.invalidateQueries({ queryKey: kipappIntegrationKeys.batches() });
        void queryClient.invalidateQueries({ queryKey: ['tim'] });
        void queryClient.invalidateQueries({ queryKey: ['proyek'] });
        void queryClient.invalidateQueries({ queryKey: ['rk-ketua'] });
        void queryClient.invalidateQueries({ queryKey: ['rk-anggota'] });
        onCompleted?.();
      }
    },
    [bridge, guard, markRemainingSkipped, onCompleted, queryClient, updateStep],
  );

  const reset = useCallback(() => {
    setSteps(createInitialSteps());
    setOverallStatus('idle');
    setCurrentScope(null);
    setBlockReason(null);
  }, []);

  const totals = useMemo(() => sumCounters(steps), [steps]);

  return {
    guard,
    steps,
    overallStatus,
    currentScope,
    blockReason,
    isRunning: overallStatus === 'running',
    totals,
    runImport,
    reset,
  };
}
