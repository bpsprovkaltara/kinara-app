'use client';

/**
 * Modul: Hook & orkestrator Kirim satu Pelaksanaan ke KIPAPP (Spec #143).
 * Tanggung jawab: Mengecek Identity Guard (`assertCanProceed()`), memanggil
 * `/integrations/kipapp/kirim/prepare`, mengeksekusi tiap segmen berurutan via
 * `bridge.pushPelaksanaanSegment`, dan segera mencatat resi ke `/integrations/kipapp/kirim/receipt`
 * setelah setiap segmen selesai. Fungsi `executeSingleKipappKirim` dirancang reusable
 * agar kirim massal (Ticket #149) dapat memakainya ulang secara langsung.
 */

import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiPost } from '@/shared/lib/api-client';
import { useKipappBridgeContext } from '@/presentation/providers/kipapp-bridge-provider';
import type {
  KipappIdentityGuardCheckResult,
  KipappIdentityGuardState,
} from '@/presentation/hooks/use-kipapp-identity-guard';
import type { KipappBridge } from '@/shared/kipapp-bridge/bridge';
import type { KipappKirimPrepareResult } from '@/application/services/kipapp/kipapp-kirim-service';

export interface KipappReceiptRequestBody {
  aktivitasId: string;
  segmentStart: string;
  segmentEnd: string;
  payloadHash: string;
  success: boolean;
  externalId?: string | null;
  errorMessage?: string | null;
}

export interface ExecuteSingleKipappKirimDeps {
  assertCanProceed: () => Promise<KipappIdentityGuardCheckResult>;
  bridge: KipappBridge;
  prepareApi?: (aktivitasId: string) => Promise<KipappKirimPrepareResult>;
  receiptApi?: (body: KipappReceiptRequestBody) => Promise<unknown>;
  /** Lewati pengecekan Identity Guard bila pemanggil (mis. bulk send) sudah memverifikasi di awal batch. */
  skipIdentityGuard?: boolean;
  /** Callback opsional untuk membatalkan pengiriman sebelum segmen berikutnya dimulai. */
  shouldCancel?: () => boolean;
}

export interface SingleKipappKirimResult {
  ok: boolean;
  blockedByGuard: boolean;
  cancelled?: boolean;
  message: string;
  sentCount: number;
  skippedCount: number;
  failedSegment: { segmentStart: string; segmentEnd: string } | null;
}

async function defaultPrepareApi(aktivitasId: string): Promise<KipappKirimPrepareResult> {
  const res = await apiPost<KipappKirimPrepareResult>('/integrations/kipapp/kirim/prepare', {
    aktivitasId,
  });
  if (!res.data) {
    throw new Error('Respons penyiapan kirim KIPAPP tidak memuat data.');
  }
  return res.data;
}

async function defaultReceiptApi(body: KipappReceiptRequestBody): Promise<unknown> {
  return apiPost('/integrations/kipapp/kirim/receipt', body);
}

/**
 * Orkestrator murni kirim 1 aktivitas ke KIPAPP (dapat dipakai ulang oleh single & bulk Kirim).
 */
export async function executeSingleKipappKirim(
  deps: ExecuteSingleKipappKirimDeps,
  aktivitasId: string,
): Promise<SingleKipappKirimResult> {
  if (!deps.skipIdentityGuard) {
    const guardCheck = await deps.assertCanProceed();
    if (!guardCheck.ok) {
      return {
        ok: false,
        blockedByGuard: true,
        message: guardCheck.message,
        sentCount: 0,
        skippedCount: 0,
        failedSegment: null,
      };
    }
  }

  const prepareApi = deps.prepareApi ?? defaultPrepareApi;
  const receiptApi = deps.receiptApi ?? defaultReceiptApi;

  let prepared: KipappKirimPrepareResult;
  try {
    prepared = await prepareApi(aktivitasId);
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Gagal menyiapkan data pengiriman KIPAPP.';
    return {
      ok: false,
      blockedByGuard: false,
      message,
      sentCount: 0,
      skippedCount: 0,
      failedSegment: null,
    };
  }

  let sentCount = 0;
  let skippedCount = 0;

  for (const segment of prepared.segments) {
    if (deps.shouldCancel?.()) {
      return {
        ok: false,
        blockedByGuard: false,
        cancelled: true,
        message: 'Pengiriman pelaksanaan dibatalkan.',
        sentCount,
        skippedCount,
        failedSegment: null,
      };
    }

    if (segment.action === 'skip') {
      skippedCount += 1;
      continue;
    }

    const pushResponse = await deps.bridge.pushPelaksanaanSegment({
      kipappRkId: segment.kipappRkId,
      segmentStart: segment.segmentStart,
      segmentEnd: segment.segmentEnd,
      title: segment.title,
      description: segment.description,
      buktiDukungUrl: segment.buktiDukungUrl,
      externalId: segment.externalId,
    });

    if (pushResponse.ok) {
      try {
        await receiptApi({
          aktivitasId,
          segmentStart: segment.segmentStart,
          segmentEnd: segment.segmentEnd,
          payloadHash: segment.payloadHash,
          success: true,
          externalId: pushResponse.data.externalId,
        });
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? `Pelaksanaan terkirim ke KIPAPP, tetapi gagal mencatat resi: ${err.message}`
            : 'Pelaksanaan terkirim ke KIPAPP, tetapi gagal mencatat resi di Kinara.';
        return {
          ok: false,
          blockedByGuard: false,
          message,
          sentCount,
          skippedCount,
          failedSegment: {
            segmentStart: segment.segmentStart,
            segmentEnd: segment.segmentEnd,
          },
        };
      }
      sentCount += 1;
    } else {
      try {
        await receiptApi({
          aktivitasId,
          segmentStart: segment.segmentStart,
          segmentEnd: segment.segmentEnd,
          payloadHash: segment.payloadHash,
          success: false,
          errorMessage: pushResponse.error.message,
        });
      } catch {
        // Jangan biarkan galat simpan resi gagal melempar keluar dan membatalkan antrean kirim massal.
      }
      return {
        ok: false,
        blockedByGuard: false,
        message: pushResponse.error.message,
        sentCount,
        skippedCount,
        failedSegment: {
          segmentStart: segment.segmentStart,
          segmentEnd: segment.segmentEnd,
        },
      };
    }
  }

  return {
    ok: true,
    blockedByGuard: false,
    message:
      sentCount > 0
        ? `Pelaksanaan berhasil dikirim ke KIPAPP (${sentCount} segmen).`
        : 'Seluruh segmen pelaksanaan sudah terkirim ke KIPAPP.',
    sentCount,
    skippedCount,
    failedSegment: null,
  };
}

/** Hook React untuk mengirim satu aktivitas ke KIPAPP dari halaman /task. */
export function useKipappKirimSingle(guard: KipappIdentityGuardState) {
  const { bridge } = useKipappBridgeContext();
  const queryClient = useQueryClient();
  const [sendingAktivitasId, setSendingAktivitasId] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [guardBlocked, setGuardBlocked] = useState(false);

  const kirimSingle = useCallback(
    async (aktivitasId: string): Promise<SingleKipappKirimResult> => {
      setSendingAktivitasId(aktivitasId);
      setLastError(null);
      setGuardBlocked(false);

      try {
        const result = await executeSingleKipappKirim(
          {
            assertCanProceed: guard.assertCanProceed,
            bridge,
          },
          aktivitasId,
        );

        if (result.ok) {
          toast.success(result.message);
        } else {
          setLastError(result.message);
          setGuardBlocked(result.blockedByGuard);
          toast.error(result.message);
        }

        if (result.sentCount > 0 || result.failedSegment) {
          await queryClient.invalidateQueries({ queryKey: ['aktivitas'] });
        }

        return result;
      } finally {
        setSendingAktivitasId(null);
      }
    },
    [bridge, guard.assertCanProceed, queryClient],
  );

  return {
    kirimSingle,
    sendingAktivitasId,
    isSending: sendingAktivitasId !== null,
    lastError,
    guardBlocked,
  };
}
