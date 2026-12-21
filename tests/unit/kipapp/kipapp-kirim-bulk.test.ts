import { describe, expect, it, mock } from 'bun:test';
import { FakeKipappBridge } from '@/shared/kipapp-bridge/fake-bridge';
import type { KipappKirimPrepareResult } from '@/application/services/kipapp/kipapp-kirim-service';
import type { KipappIdentityGuardCheckResult } from '@/presentation/hooks/use-kipapp-identity-guard';
import type { KipappReceiptRequestBody } from '@/presentation/hooks/use-kipapp-kirim';
import {
  executeBulkKipappKirim,
  selectKipappReadyToSendItems,
  type KipappBulkProgress,
} from '@/presentation/hooks/use-kipapp-kirim-bulk';

const VERIFIED_GUARD: KipappIdentityGuardCheckResult = {
  ok: true,
  status: 'verified',
  matchedBy: 'nip',
  profile: {
    kipappPegawaiId: '119403',
    nip: '197712082000121002',
    nipBps: '340016185',
    nama: 'Dr. Mustaqim',
    jabatan: 'Kepala',
    unitKerja: 'BPS',
  },
};

function makePrepareResult(
  aktivitasId: string,
  segments: KipappKirimPrepareResult['segments'],
): KipappKirimPrepareResult {
  return {
    aktivitasId,
    kipappRkId: 'rk-55',
    status: 'belum_dikirim',
    hasLocalOnlyEvidence: false,
    buktiDukungUrl: 'https://example.com/bukti',
    segments,
  };
}

describe('selectKipappReadyToSendItems', () => {
  it('hanya memilih aktivitas layak berstatus belum_dikirim atau perlu_kirim_ulang', () => {
    const selected = selectKipappReadyToSendItems([
      {
        id: 'akt-1',
        name: 'Belum dikirim',
        kipappDelivery: {
          eligible: true,
          ineligibilityReason: null,
          status: 'belum_dikirim',
          hasLocalOnlyEvidence: false,
          totalSegments: 1,
          sentSegments: 0,
        },
      },
      {
        id: 'akt-2',
        name: 'Sudah terkirim',
        kipappDelivery: {
          eligible: true,
          ineligibilityReason: null,
          status: 'terkirim',
          hasLocalOnlyEvidence: false,
          totalSegments: 1,
          sentSegments: 1,
        },
      },
      {
        id: 'akt-3',
        name: 'Perlu ulang',
        kipappDelivery: {
          eligible: true,
          ineligibilityReason: null,
          status: 'perlu_kirim_ulang',
          hasLocalOnlyEvidence: false,
          totalSegments: 2,
          sentSegments: 1,
        },
      },
      {
        id: 'akt-4',
        name: 'Tidak layak',
        kipappDelivery: {
          eligible: false,
          ineligibilityReason: 'Belum DONE',
          status: null,
          hasLocalOnlyEvidence: false,
          totalSegments: 0,
          sentSegments: 0,
        },
      },
      {
        id: 'akt-5',
        name: 'Tanpa metadata',
      },
    ]);

    expect(selected).toEqual([
      { id: 'akt-1', name: 'Belum dikirim' },
      { id: 'akt-3', name: 'Perlu ulang' },
    ]);
  });
});

describe('executeBulkKipappKirim', () => {
  it('memeriksa Identity Guard satu kali, mengirim berurutan, dan melaporkan progres hingga selesai', async () => {
    const assertCanProceed = mock(async () => VERIFIED_GUARD);
    const events: string[] = [];
    let inFlight = 0;
    let maxConcurrency = 0;

    const bridge = new FakeKipappBridge({
      state: 'connected',
      pushPelaksanaanHandler: async (payload) => {
        inFlight += 1;
        maxConcurrency = Math.max(maxConcurrency, inFlight);
        events.push(`push:${payload.title}:${payload.segmentStart}`);
        await Promise.resolve();
        inFlight -= 1;
        return {
          ok: true,
          data: { externalId: `ext-${payload.title}-${payload.segmentStart}`, operation: 'create' },
        };
      },
    });

    const receipts: KipappReceiptRequestBody[] = [];
    const prepareApi = mock(async (aktivitasId: string) => {
      events.push(`prepare:${aktivitasId}`);
      if (aktivitasId === 'akt-1') {
        return makePrepareResult('akt-1', [
          {
            segmentStart: '2026-03-25',
            segmentEnd: '2026-03-31',
            action: 'create',
            externalId: null,
            payloadHash: 'h-1a',
            kipappRkId: 'rk-55',
            title: 'Akt 1',
            description: null,
            buktiDukungUrl: null,
          },
          {
            segmentStart: '2026-04-01',
            segmentEnd: '2026-04-05',
            action: 'create',
            externalId: null,
            payloadHash: 'h-1b',
            kipappRkId: 'rk-55',
            title: 'Akt 1',
            description: null,
            buktiDukungUrl: null,
          },
        ]);
      }
      return makePrepareResult('akt-2', [
        {
          segmentStart: '2026-04-10',
          segmentEnd: '2026-04-10',
          action: 'create',
          externalId: null,
          payloadHash: 'h-2a',
          kipappRkId: 'rk-55',
          title: 'Akt 2',
          description: null,
          buktiDukungUrl: null,
        },
      ]);
    });

    const receiptApi = mock(async (body: KipappReceiptRequestBody) => {
      events.push(`receipt:${body.aktivitasId}:${body.segmentStart}:${body.success}`);
      receipts.push(body);
    });

    const progressUpdates: KipappBulkProgress[] = [];

    const result = await executeBulkKipappKirim(
      {
        assertCanProceed,
        bridge,
        prepareApi,
        receiptApi,
        onProgress: (p) => progressUpdates.push({ ...p }),
      },
      [
        { id: 'akt-1', name: 'Akt 1' },
        { id: 'akt-2', name: 'Akt 2' },
      ],
    );

    expect(assertCanProceed).toHaveBeenCalledTimes(1);
    expect(maxConcurrency).toBe(1);
    expect(result.status).toBe('completed');
    expect(result.blockedByGuard).toBe(false);
    expect(result.succeededItems).toEqual([
      { id: 'akt-1', name: 'Akt 1' },
      { id: 'akt-2', name: 'Akt 2' },
    ]);
    expect(result.failedItems).toEqual([]);
    expect(result.cancelledCount).toBe(0);

    // Resi dicatat segera setelah tiap segmen berhasil (atomik berurutan)
    expect(events).toEqual([
      'prepare:akt-1',
      'push:Akt 1:2026-03-25',
      'receipt:akt-1:2026-03-25:true',
      'push:Akt 1:2026-04-01',
      'receipt:akt-1:2026-04-01:true',
      'prepare:akt-2',
      'push:Akt 2:2026-04-10',
      'receipt:akt-2:2026-04-10:true',
    ]);
    expect(receipts).toHaveLength(3);
    expect(progressUpdates[0]).toMatchObject({
      currentIndex: 1,
      total: 2,
      currentItem: { id: 'akt-1', name: 'Akt 1' },
    });
    expect(progressUpdates[1]).toMatchObject({
      currentIndex: 2,
      total: 2,
      currentItem: { id: 'akt-2', name: 'Akt 2' },
      succeededCount: 1,
    });
  });

  it('memblokir antrean bila Identity Guard gagal tanpa memanggil prepare atau bridge', async () => {
    const assertCanProceed = mock(
      async (): Promise<KipappIdentityGuardCheckResult> => ({
        ok: false,
        status: 'mismatch',
        message: 'Akun KIPAPP aktif tidak cocok.',
        activeProfile: null,
      }),
    );
    const pushSpy = mock(async () => ({
      ok: true as const,
      data: { externalId: 'ext-1', operation: 'create' as const },
    }));
    const bridge = new FakeKipappBridge({ state: 'connected', pushPelaksanaanHandler: pushSpy });
    const prepareApi = mock(async () => makePrepareResult('akt-1', []));
    const receiptApi = mock(async () => {});

    const result = await executeBulkKipappKirim(
      { assertCanProceed, bridge, prepareApi, receiptApi },
      [{ id: 'akt-1', name: 'Akt 1' }],
    );

    expect(assertCanProceed).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('blocked');
    expect(result.blockedByGuard).toBe(true);
    expect(result.guardMessage).toContain('tidak cocok');
    expect(prepareApi).not.toHaveBeenCalled();
    expect(pushSpy).not.toHaveBeenCalled();
    expect(receiptApi).not.toHaveBeenCalled();
  });

  it('menjaga resi item/segmen yang berhasil saat gagal di tengah antrean dan hanya mengulang item/segmen gagal', async () => {
    const assertCanProceed = mock(async () => VERIFIED_GUARD);
    const savedReceipts = new Map<string, { externalId: string; payloadHash: string }>();
    let failAkt2Seg2 = true;
    const pushedSegments: string[] = [];

    const bridge = new FakeKipappBridge({
      state: 'connected',
      pushPelaksanaanHandler: async (payload) => {
        const key = `${payload.title}:${payload.segmentStart}`;
        pushedSegments.push(key);
        if (payload.title === 'Akt 2' && payload.segmentStart === '2026-04-01' && failAkt2Seg2) {
          return {
            ok: false,
            error: { code: 'KIPAPP_HTTP_ERROR', message: 'Timeout KIPAPP pada segmen Q2' },
          };
        }
        return {
          ok: true,
          data: { externalId: `ext-${key}`, operation: 'create' },
        };
      },
    });

    const prepareApi = mock(async (aktivitasId: string): Promise<KipappKirimPrepareResult> => {
      const specs: Record<string, Array<{ title: string; start: string; end: string; hash: string }>> = {
        'akt-1': [{ title: 'Akt 1', start: '2026-03-01', end: '2026-03-05', hash: 'h1' }],
        'akt-2': [
          { title: 'Akt 2', start: '2026-03-25', end: '2026-03-31', hash: 'h2a' },
          { title: 'Akt 2', start: '2026-04-01', end: '2026-04-05', hash: 'h2b' },
        ],
        'akt-3': [{ title: 'Akt 3', start: '2026-04-10', end: '2026-04-12', hash: 'h3' }],
      };
      return makePrepareResult(
        aktivitasId,
        specs[aktivitasId].map((s) => {
          const saved = savedReceipts.get(`${aktivitasId}:${s.start}`);
          return {
            segmentStart: s.start,
            segmentEnd: s.end,
            action: saved ? 'skip' : 'create',
            externalId: saved?.externalId ?? null,
            payloadHash: s.hash,
            kipappRkId: 'rk-55',
            title: s.title,
            description: null,
            buktiDukungUrl: null,
          };
        }),
      );
    });

    const receiptApi = mock(async (body: KipappReceiptRequestBody) => {
      if (body.success && body.externalId) {
        savedReceipts.set(`${body.aktivitasId}:${body.segmentStart}`, {
          externalId: body.externalId,
          payloadHash: body.payloadHash,
        });
      }
    });

    const firstRun = await executeBulkKipappKirim(
      { assertCanProceed, bridge, prepareApi, receiptApi },
      [
        { id: 'akt-1', name: 'Akt 1' },
        { id: 'akt-2', name: 'Akt 2' },
        { id: 'akt-3', name: 'Akt 3' },
      ],
    );

    expect(firstRun.status).toBe('partial');
    expect(firstRun.succeededItems).toEqual([
      { id: 'akt-1', name: 'Akt 1' },
      { id: 'akt-3', name: 'Akt 3' },
    ]);
    expect(firstRun.failedItems).toEqual([
      { id: 'akt-2', name: 'Akt 2', reason: 'Timeout KIPAPP pada segmen Q2' },
    ]);
    // Resi Akt 1, Akt 2 segmen 1, dan Akt 3 semuanya sudah tersimpan
    expect(Array.from(savedReceipts.keys()).sort()).toEqual([
      'akt-1:2026-03-01',
      'akt-2:2026-03-25',
      'akt-3:2026-04-10',
    ]);

    // Ulangi hanya yang gagal (Akt 2): segmen 1 di-skip, hanya segmen 2 yang dikirim
    pushedSegments.length = 0;
    failAkt2Seg2 = false;

    const retryRun = await executeBulkKipappKirim(
      { assertCanProceed, bridge, prepareApi, receiptApi },
      firstRun.failedItems.map((f) => ({ id: f.id, name: f.name })),
    );

    expect(retryRun.status).toBe('completed');
    expect(retryRun.succeededItems).toEqual([{ id: 'akt-2', name: 'Akt 2' }]);
    expect(retryRun.failedItems).toEqual([]);
    expect(pushedSegments).toEqual(['Akt 2:2026-04-01']);
    expect(savedReceipts.has('akt-2:2026-04-01')).toBe(true);
  });

  it('menghentikan antrean secara bersih saat dibatalkan sambil mempertahankan item yang sudah terkirim', async () => {
    const assertCanProceed = mock(async () => VERIFIED_GUARD);
    let cancelled = false;
    const pushed: string[] = [];

    const bridge = new FakeKipappBridge({
      state: 'connected',
      pushPelaksanaanHandler: async (payload) => {
        pushed.push(payload.title);
        // Batalkan setelah item pertama berhasil dikirim
        if (payload.title === 'Akt 1') {
          cancelled = true;
        }
        return {
          ok: true,
          data: { externalId: `ext-${payload.title}`, operation: 'create' },
        };
      },
    });

    const prepareApi = mock(async (aktivitasId: string) =>
      makePrepareResult(aktivitasId, [
        {
          segmentStart: '2026-03-01',
          segmentEnd: '2026-03-02',
          action: 'create',
          externalId: null,
          payloadHash: `h-${aktivitasId}`,
          kipappRkId: 'rk-55',
          title: aktivitasId === 'akt-1' ? 'Akt 1' : aktivitasId === 'akt-2' ? 'Akt 2' : 'Akt 3',
          description: null,
          buktiDukungUrl: null,
        },
      ]),
    );
    const receiptApi = mock(async () => {});

    const result = await executeBulkKipappKirim(
      {
        assertCanProceed,
        bridge,
        prepareApi,
        receiptApi,
        shouldCancel: () => cancelled,
      },
      [
        { id: 'akt-1', name: 'Akt 1' },
        { id: 'akt-2', name: 'Akt 2' },
        { id: 'akt-3', name: 'Akt 3' },
      ],
    );

    expect(result.status).toBe('cancelled');
    expect(result.succeededItems).toEqual([{ id: 'akt-1', name: 'Akt 1' }]);
    expect(result.failedItems).toEqual([]);
    expect(result.cancelledCount).toBe(2);
    expect(pushed).toEqual(['Akt 1']);
    expect(receiptApi).toHaveBeenCalledTimes(1);
  });

  it('menghentikan pengiriman antar-segmen pada aktivitas lintas triwulan sambil menyimpan resi segmen pertama', async () => {
    const assertCanProceed = mock(async () => VERIFIED_GUARD);
    let cancelled = false;
    const pushedSegments: string[] = [];

    const bridge = new FakeKipappBridge({
      state: 'connected',
      pushPelaksanaanHandler: async (payload) => {
        pushedSegments.push(payload.segmentStart);
        if (payload.segmentStart === '2026-03-25') {
          cancelled = true;
        }
        return {
          ok: true,
          data: { externalId: `ext-${payload.segmentStart}`, operation: 'create' },
        };
      },
    });

    const prepareApi = mock(async () =>
      makePrepareResult('akt-1', [
        {
          segmentStart: '2026-03-25',
          segmentEnd: '2026-03-31',
          action: 'create',
          externalId: null,
          payloadHash: 'h-q1',
          kipappRkId: 'rk-55',
          title: 'Lintas Triwulan',
          description: null,
          buktiDukungUrl: null,
        },
        {
          segmentStart: '2026-04-01',
          segmentEnd: '2026-04-05',
          action: 'create',
          externalId: null,
          payloadHash: 'h-q2',
          kipappRkId: 'rk-55',
          title: 'Lintas Triwulan',
          description: null,
          buktiDukungUrl: null,
        },
      ]),
    );
    const receiptApi = mock(async () => {});

    const result = await executeBulkKipappKirim(
      {
        assertCanProceed,
        bridge,
        prepareApi,
        receiptApi,
        shouldCancel: () => cancelled,
      },
      [{ id: 'akt-1', name: 'Lintas Triwulan' }],
    );

    expect(result.status).toBe('cancelled');
    expect(result.cancelledCount).toBe(1);
    expect(pushedSegments).toEqual(['2026-03-25']);
    expect(receiptApi).toHaveBeenCalledTimes(1);
  });
});
