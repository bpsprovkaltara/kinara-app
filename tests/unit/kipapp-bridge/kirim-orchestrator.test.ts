import { describe, expect, it, mock } from 'bun:test';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import { executeSingleKipappKirim } from '@/presentation/hooks/use-kipapp-kirim';
import type { KipappKirimPrepareResult } from '@/application/services/kipapp/kipapp-kirim-service';

describe('executeSingleKipappKirim orchestrator', () => {
  it('memblokir pengiriman bila Identity Guard menolak tanpa memanggil prepare atau bridge', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected' });
    const pushSpy = mock(async () => ({
      ok: true as const,
      data: { externalId: 'keg-1', operation: 'create' as const },
    }));
    bridge.setPushPelaksanaanHandler(pushSpy);

    const prepareFn = mock(async () => ({} as KipappKirimPrepareResult));
    const receiptFn = mock(async () => ({}));

    const result = await executeSingleKipappKirim(
      {
        assertCanProceed: async () => ({
          ok: false,
          status: 'mismatch',
          message: 'Akun KIPAPP aktif tidak cocok dengan akun Kinara Anda.',
          activeProfile: null,
        }),
        bridge,
        prepareApi: prepareFn,
        receiptApi: receiptFn,
      },
      'akt-1',
    );

    expect(result).toEqual({
      ok: false,
      blockedByGuard: true,
      message: 'Akun KIPAPP aktif tidak cocok dengan akun Kinara Anda.',
      sentCount: 0,
      skippedCount: 0,
      failedSegment: null,
    });
    expect(prepareFn).not.toHaveBeenCalled();
    expect(pushSpy).not.toHaveBeenCalled();
    expect(receiptFn).not.toHaveBeenCalled();
  });

  it('menjalankan segmen berurutan, melewati skip, dan mencatat receipt segera setelah tiap segmen', async () => {
    const callOrder: string[] = [];
    const bridge = new FakeKipappBridge({ state: 'connected' });
    bridge.setPushPelaksanaanHandler(async (payload) => {
      callOrder.push(`push:${payload.segmentStart}`);
      if (payload.segmentStart === '2026-04-01') {
        return {
          ok: false,
          error: { code: 'NETWORK_ERROR', message: 'Timeout KIPAPP Q2' },
        };
      }
      return {
        ok: true,
        data: { externalId: 'keg-q1', operation: 'create' },
      };
    });

    const prepared: KipappKirimPrepareResult = {
      aktivitasId: 'akt-1',
      kipappRkId: 'rk-55',
      status: 'belum_dikirim',
      hasLocalOnlyEvidence: false,
      buktiDukungUrl: 'https://drive.google.com/file/d/1',
      segments: [
        {
          segmentStart: '2026-01-01',
          segmentEnd: '2026-01-10',
          action: 'skip',
          externalId: 'keg-prev',
          payloadHash: 'h0',
          kipappRkId: 'rk-55',
          title: 'Tugas',
          description: null,
          buktiDukungUrl: 'https://drive.google.com/file/d/1',
        },
        {
          segmentStart: '2026-03-25',
          segmentEnd: '2026-03-31',
          action: 'create',
          externalId: null,
          payloadHash: 'h1',
          kipappRkId: 'rk-55',
          title: 'Tugas',
          description: null,
          buktiDukungUrl: 'https://drive.google.com/file/d/1',
        },
        {
          segmentStart: '2026-04-01',
          segmentEnd: '2026-04-05',
          action: 'create',
          externalId: null,
          payloadHash: 'h2',
          kipappRkId: 'rk-55',
          title: 'Tugas',
          description: null,
          buktiDukungUrl: 'https://drive.google.com/file/d/1',
        },
      ],
    };

    const receiptCalls: Array<Record<string, unknown>> = [];
    const result = await executeSingleKipappKirim(
      {
        assertCanProceed: async () => ({
          ok: true,
          status: 'verified',
          matchedBy: 'nip',
          profile: {
            kipappPegawaiId: '119403',
            nip: '197712082000121002',
            nipBps: null,
            nama: 'Pegawai',
            jabatan: null,
            unitKerja: null,
          },
        }),
        bridge,
        prepareApi: async () => prepared,
        receiptApi: async (body) => {
          callOrder.push(`receipt:${body.segmentStart}:${body.success}`);
          receiptCalls.push(body as unknown as Record<string, unknown>);
          return {};
        },
      },
      'akt-1',
    );

    expect(callOrder).toEqual([
      'push:2026-03-25',
      'receipt:2026-03-25:true',
      'push:2026-04-01',
      'receipt:2026-04-01:false',
    ]);
    expect(receiptCalls[0]).toMatchObject({
      segmentStart: '2026-03-25',
      success: true,
      externalId: 'keg-q1',
    });
    expect(receiptCalls[1]).toMatchObject({
      segmentStart: '2026-04-01',
      success: false,
      errorMessage: 'Timeout KIPAPP Q2',
    });
    expect(result).toMatchObject({
      ok: false,
      blockedByGuard: false,
      sentCount: 1,
      skippedCount: 1,
      failedSegment: { segmentStart: '2026-04-01', segmentEnd: '2026-04-05' },
    });
  });

  it('menangkap galat receiptApi tanpa melempar agar antrean kirim massal tidak terhenti', async () => {
    const bridge = new FakeKipappBridge({ state: 'connected' });
    bridge.setPushPelaksanaanHandler(async () => ({
      ok: true,
      data: { externalId: 'keg-q1', operation: 'create' },
    }));

    const prepared: KipappKirimPrepareResult = {
      aktivitasId: 'akt-1',
      kipappRkId: 'rk-55',
      status: 'belum_dikirim',
      hasLocalOnlyEvidence: false,
      buktiDukungUrl: null,
      segments: [
        {
          segmentStart: '2026-03-25',
          segmentEnd: '2026-03-31',
          action: 'create',
          externalId: null,
          payloadHash: 'h1',
          kipappRkId: 'rk-55',
          title: 'Tugas',
          description: null,
          buktiDukungUrl: null,
        },
      ],
    };

    const verifiedGuard = async () => ({
      ok: true as const,
      status: 'verified' as const,
      matchedBy: 'nip' as const,
      profile: {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: null,
        nama: 'Pegawai',
        jabatan: null,
        unitKerja: null,
      },
    });

    const okReceiptFail = await executeSingleKipappKirim(
      {
        assertCanProceed: verifiedGuard,
        bridge,
        prepareApi: async () => prepared,
        receiptApi: async () => {
          throw new Error('503 Service Unavailable');
        },
      },
      'akt-1',
    );

    expect(okReceiptFail).toEqual({
      ok: false,
      blockedByGuard: false,
      message: 'Pelaksanaan terkirim ke KIPAPP, tetapi gagal mencatat resi: 503 Service Unavailable',
      sentCount: 0,
      skippedCount: 0,
      failedSegment: { segmentStart: '2026-03-25', segmentEnd: '2026-03-31' },
    });

    // Juga saat push gagal DAN receiptApi gagal → tetap mengembalikan pesan galat KIPAPP tanpa melempar.
    bridge.setPushPelaksanaanHandler(async () => ({
      ok: false,
      error: { code: 'NETWORK_ERROR', message: 'KIPAPP timeout' },
    }));

    const errReceiptFail = await executeSingleKipappKirim(
      {
        assertCanProceed: verifiedGuard,
        bridge,
        prepareApi: async () => prepared,
        receiptApi: async () => {
          throw new Error('DB busy');
        },
      },
      'akt-1',
    );

    expect(errReceiptFail).toEqual({
      ok: false,
      blockedByGuard: false,
      message: 'KIPAPP timeout',
      sentCount: 0,
      skippedCount: 0,
      failedSegment: { segmentStart: '2026-03-25', segmentEnd: '2026-03-31' },
    });
  });
});
