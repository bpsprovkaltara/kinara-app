'use client';

/**
 * Modul: Hook & orkestrator Kirim massal Pelaksanaan ke KIPAPP (Spec #143, Ticket #149).
 * Tanggung jawab: Memilih aktivitas siap kirim (`belum_dikirim` / `perlu_kirim_ulang`),
 * mengecek Identity Guard sekali di awal batch, memproses antrean secara berurutan
 * dengan `executeSingleKipappKirim`, mendukung pembatalan bersih, serta retry khusus
 * item yang gagal tanpa menduplikasi item/segmen yang sudah Terkirim.
 */

import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import {
  executeSingleKipappKirim,
  type KipappReceiptRequestBody,
} from '@/presentation/hooks/use-kipapp-kirim';
import type {
  KipappIdentityGuardCheckResult,
  KipappIdentityGuardState,
} from '@/presentation/hooks/use-kipapp-identity-guard';
import type { KipappDeliverySummary } from '@/core/services/kipapp-kirim';
import type { KipappBridge } from '@/shared/kipapp-bridge/bridge';
import type { KipappKirimPrepareResult } from '@/application/services/kipapp/kipapp-kirim-service';

export interface KipappBulkQueueItem {
  id: string;
  name: string;
}

export interface KipappBulkFailedItem {
  id: string;
  name: string;
  reason: string;
}

export interface KipappBulkProgress {
  currentIndex: number;
  total: number;
  currentItem: KipappBulkQueueItem | null;
  succeededCount: number;
  failedCount: number;
  cancelledCount: number;
}

export type BulkKipappKirimStatus =
  | 'idle'
  | 'running'
  | 'completed'
  | 'partial'
  | 'cancelled'
  | 'blocked';

export interface BulkKipappKirimResult {
  status: Exclude<BulkKipappKirimStatus, 'idle' | 'running'>;
  blockedByGuard: boolean;
  guardMessage: string | null;
  total: number;
  succeededItems: KipappBulkQueueItem[];
  failedItems: KipappBulkFailedItem[];
  cancelledCount: number;
}

export interface ExecuteBulkKipappKirimDeps {
  assertCanProceed: () => Promise<KipappIdentityGuardCheckResult>;
  bridge: KipappBridge;
  prepareApi?: (aktivitasId: string) => Promise<KipappKirimPrepareResult>;
  receiptApi?: (body: KipappReceiptRequestBody) => Promise<unknown>;
  shouldCancel?: () => boolean;
  onProgress?: (progress: KipappBulkProgress) => void;
}

export interface KipappDeliveryCandidate {
  id: string;
  name: string;
  kipappDelivery?: KipappDeliverySummary | null;
}

/**
 * Memilih aktivitas layak milik sendiri yang berstatus `belum_dikirim`
 * atau `perlu_kirim_ulang` sesuai daftar/filter aktif di `/task`.
 */
export function selectKipappReadyToSendItems(
  tasks: ReadonlyArray<KipappDeliveryCandidate>,
): KipappBulkQueueItem[] {
  const ready: KipappBulkQueueItem[] = [];
  for (const task of tasks) {
    const delivery = task.kipappDelivery;
    if (
      delivery &&
      delivery.eligible &&
      (delivery.status === 'belum_dikirim' || delivery.status === 'perlu_kirim_ulang')
    ) {
      ready.push({ id: task.id, name: task.name });
    }
  }
  return ready;
}

/**
 * Orkestrator murni kirim massal Pelaksanaan ke KIPAPP secara sekuensial.
 * Memverifikasi Identity Guard 1 kali sebelum antrean berjalan, lalu mendelegasikan
 * setiap aktivitas ke `executeSingleKipappKirim` dengan `skipIdentityGuard: true`.
 */
export async function executeBulkKipappKirim(
  deps: ExecuteBulkKipappKirimDeps,
  items: ReadonlyArray<KipappBulkQueueItem>,
): Promise<BulkKipappKirimResult> {
  if (items.length === 0) {
    return {
      status: 'completed',
      blockedByGuard: false,
      guardMessage: null,
      total: 0,
      succeededItems: [],
      failedItems: [],
      cancelledCount: 0,
    };
  }

  const guardCheck = await deps.assertCanProceed();
  if (!guardCheck.ok) {
    return {
      status: 'blocked',
      blockedByGuard: true,
      guardMessage: guardCheck.message,
      total: items.length,
      succeededItems: [],
      failedItems: [],
      cancelledCount: 0,
    };
  }

  const succeededItems: KipappBulkQueueItem[] = [];
  const failedItems: KipappBulkFailedItem[] = [];
  let cancelledCount = 0;
  let wasCancelled = false;

  for (let i = 0; i < items.length; i += 1) {
    if (deps.shouldCancel?.()) {
      wasCancelled = true;
      cancelledCount = items.length - i;
      break;
    }

    const item = items[i];
    deps.onProgress?.({
      currentIndex: i + 1,
      total: items.length,
      currentItem: item,
      succeededCount: succeededItems.length,
      failedCount: failedItems.length,
      cancelledCount: 0,
    });

    const singleResult = await executeSingleKipappKirim(
      {
        assertCanProceed: deps.assertCanProceed,
        bridge: deps.bridge,
        prepareApi: deps.prepareApi,
        receiptApi: deps.receiptApi,
        skipIdentityGuard: true,
        shouldCancel: deps.shouldCancel,
      },
      item.id,
    );

    if (singleResult.cancelled) {
      wasCancelled = true;
      cancelledCount = items.length - i;
      break;
    }

    if (singleResult.ok) {
      succeededItems.push(item);
    } else {
      failedItems.push({
        id: item.id,
        name: item.name,
        reason: singleResult.message,
      });
    }
  }

  const status: BulkKipappKirimResult['status'] = wasCancelled
    ? 'cancelled'
    : failedItems.length > 0
      ? 'partial'
      : 'completed';

  deps.onProgress?.({
    currentIndex: succeededItems.length + failedItems.length,
    total: items.length,
    currentItem: null,
    succeededCount: succeededItems.length,
    failedCount: failedItems.length,
    cancelledCount,
  });

  return {
    status,
    blockedByGuard: false,
    guardMessage: null,
    total: items.length,
    succeededItems,
    failedItems,
    cancelledCount,
  };
}

/** Hook React untuk mengelola antrean kirim massal KIPAPP, dialog progres, cancel, dan retry gagal. */
export function useKipappKirimBulk(guard: KipappIdentityGuardState) {
  const { bridge } = useKipappBridgeContext();
  const queryClient = useQueryClient();

  const cancelRequestedRef = useRef(false);
  const runningRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [phase, setPhase] = useState<BulkKipappKirimStatus>('idle');
  const [isCancelling, setIsCancelling] = useState(false);
  const [progress, setProgress] = useState<KipappBulkProgress>({
    currentIndex: 0,
    total: 0,
    currentItem: null,
    succeededCount: 0,
    failedCount: 0,
    cancelledCount: 0,
  });
  const [result, setResult] = useState<BulkKipappKirimResult | null>(null);
  const [guardBlocked, setGuardBlocked] = useState(false);

  const startBulk = useCallback(
    async (items: ReadonlyArray<KipappBulkQueueItem>): Promise<BulkKipappKirimResult | null> => {
      if (runningRef.current || items.length === 0) {
        return null;
      }

      runningRef.current = true;
      cancelRequestedRef.current = false;
      setIsOpen(true);
      setPhase('running');
      setIsCancelling(false);
      setGuardBlocked(false);
      setResult(null);
      setProgress({
        currentIndex: 0,
        total: items.length,
        currentItem: items[0] ?? null,
        succeededCount: 0,
        failedCount: 0,
        cancelledCount: 0,
      });

      try {
        const bulkResult = await executeBulkKipappKirim(
          {
            assertCanProceed: guard.assertCanProceed,
            bridge,
            shouldCancel: () => cancelRequestedRef.current,
            onProgress: (nextProgress) => setProgress(nextProgress),
          },
          items,
        );

        setResult(bulkResult);
        setPhase(bulkResult.status);
        setGuardBlocked(bulkResult.blockedByGuard);

        if (bulkResult.status === 'completed') {
          toast.success(
            `${bulkResult.succeededItems.length} pelaksanaan berhasil dikirim ke KIPAPP.`,
          );
        } else if (bulkResult.status === 'partial') {
          toast.error(
            `${bulkResult.succeededItems.length} berhasil, ${bulkResult.failedItems.length} gagal dikirim ke KIPAPP.`,
          );
        } else if (bulkResult.status === 'cancelled') {
          toast.info(
            `Pengiriman massal dibatalkan (${bulkResult.succeededItems.length} berhasil terkirim).`,
          );
        } else if (bulkResult.status === 'blocked' && bulkResult.guardMessage) {
          toast.error(bulkResult.guardMessage);
        }

        if (!bulkResult.blockedByGuard) {
          await queryClient.invalidateQueries({ queryKey: ['aktivitas'] });
        }

        return bulkResult;
      } finally {
        runningRef.current = false;
        setIsCancelling(false);
      }
    },
    [bridge, guard.assertCanProceed, queryClient],
  );

  const cancelBulk = useCallback(() => {
    if (!runningRef.current) return;
    cancelRequestedRef.current = true;
    setIsCancelling(true);
  }, []);

  const retryFailed = useCallback(async () => {
    const failed = result?.failedItems ?? [];
    if (failed.length === 0) return null;
    return startBulk(failed.map((item) => ({ id: item.id, name: item.name })));
  }, [result, startBulk]);

  const closeDialog = useCallback(() => {
    if (runningRef.current) return;
    setIsOpen(false);
  }, []);

  return {
    isOpen,
    phase,
    isRunning: phase === 'running',
    isCancelling,
    progress,
    result,
    guardBlocked,
    currentAktivitasId: phase === 'running' ? (progress.currentItem?.id ?? null) : null,
    startBulk,
    cancelBulk,
    retryFailed,
    closeDialog,
  };
}
