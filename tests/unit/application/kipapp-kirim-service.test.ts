import { describe, expect, it, mock } from 'bun:test';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { createKipappKirimService } from '@/application/services/kipapp/kipapp-kirim-service';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

interface StoredReceipt {
  id: string;
  aktivitasId: string;
  segmentStart: Date;
  segmentEnd: Date;
  externalId: string | null;
  payloadHash: string;
  sentAt: Date | null;
  lastError: string | null;
  deletedAt: Date | null;
}

function createFakePrisma(initialAktivitas: Record<string, any> | null, initialReceipts: StoredReceipt[] = []) {
  const receipts = [...initialReceipts];
  let aktivitasRecord = initialAktivitas;

  const receiptApi = {
    findFirst: mock(async ({ where }: any) => {
      const startIso = where.segmentStart.toISOString().slice(0, 10);
      const endIso = where.segmentEnd.toISOString().slice(0, 10);
      return (
        receipts.find(
          (r) =>
            r.aktivitasId === where.aktivitasId &&
            r.deletedAt === null &&
            r.segmentStart.toISOString().slice(0, 10) === startIso &&
            r.segmentEnd.toISOString().slice(0, 10) === endIso,
        ) ?? null
      );
    }),
    create: mock(async ({ data }: any) => {
      const created: StoredReceipt = {
        id: `rcpt-${receipts.length + 1}`,
        aktivitasId: data.aktivitasId,
        segmentStart: data.segmentStart,
        segmentEnd: data.segmentEnd,
        externalId: data.externalId ?? null,
        payloadHash: data.payloadHash,
        sentAt: data.sentAt ?? null,
        lastError: data.lastError ?? null,
        deletedAt: null,
      };
      receipts.push(created);
      return created;
    }),
    update: mock(async ({ where, data }: any) => {
      const target = receipts.find((r) => r.id === where.id);
      if (!target) throw new Error('Receipt not found');
      Object.assign(target, data);
      return target;
    }),
    findMany: mock(async ({ where }: any) => {
      return receipts.filter(
        (r) => r.aktivitasId === where.aktivitasId && r.deletedAt === null,
      );
    }),
  };

  const prisma = {
    aktivitas: {
      findFirst: mock(async () =>
        aktivitasRecord
          ? {
              ...aktivitasRecord,
              kipappReceipts: receipts.filter(
                (r) => r.aktivitasId === aktivitasRecord!.id && r.deletedAt === null,
              ),
            }
          : null,
      ),
      findMany: mock(async () =>
        aktivitasRecord
          ? [
              {
                ...aktivitasRecord,
                kipappReceipts: receipts.filter(
                  (r) => r.aktivitasId === aktivitasRecord!.id && r.deletedAt === null,
                ),
              },
            ]
          : [],
      ),
    },
    kipappPelaksanaanReceipt: receiptApi,
    $transaction: mock(async (fn: (tx: any) => Promise<any>) => fn(prisma)),
  };

  return {
    prisma: prisma as unknown as PrismaClient,
    receipts,
    setAktivitas(next: Record<string, any> | null) {
      aktivitasRecord = next;
    },
  };
}

function makeEligibleAktivitas(overrides: Record<string, unknown> = {}) {
  return {
    id: 'akt-1',
    name: 'Pengolahan Susenas',
    description: 'Validasi kuesioner',
    status: 'DONE',
    deletedAt: null,
    pegawaiId: null,
    startDate: new Date('2026-03-25T00:00:00.000Z'),
    dueDate: new Date('2026-04-05T00:00:00.000Z'),
    completedAt: null,
    rkAnggota: {
      deletedAt: null,
      anggota: [{ pegawaiId: 'peg-1', kipappRkId: 'rk-kipapp-55', deletedAt: null }],
    },
    lampiran: [
      {
        status: 'APPROVED',
        deletedAt: null,
        url: 'https://drive.google.com/file/d/bukti-1',
        filePath: null,
      },
    ],
    ...overrides,
  };
}

describe('kipapp-kirim-service', () => {
  it('prepare memecah lintas triwulan dan retry parsial hanya mengirim segmen 2 tanpa menggandakan segmen 1', async () => {
    const fake = createFakePrisma(makeEligibleAktivitas());
    const service = createKipappKirimService({
      prisma: fake.prisma,
      appBaseUrl: 'https://kinara.bps.go.id',
    });

    // 1. Prepare awal → 2 segmen dengan action create
    const firstPlan = await service.prepare({ aktivitasId: 'akt-1', pegawaiId: 'peg-1' });
    expect(firstPlan.status).toBe('belum_dikirim');
    expect(firstPlan.hasLocalOnlyEvidence).toBe(false);
    expect(firstPlan.segments).toHaveLength(2);
    expect(firstPlan.segments[0]).toMatchObject({
      segmentStart: '2026-03-25',
      segmentEnd: '2026-03-31',
      action: 'create',
      externalId: null,
    });
    expect(firstPlan.segments[1]).toMatchObject({
      segmentStart: '2026-04-01',
      segmentEnd: '2026-04-05',
      action: 'create',
      externalId: null,
    });

    // 2. Segmen 1 berhasil, segmen 2 gagal jaringan
    const rec1 = await service.recordReceipt({
      aktivitasId: 'akt-1',
      pegawaiId: 'peg-1',
      segmentStart: firstPlan.segments[0].segmentStart,
      segmentEnd: firstPlan.segments[0].segmentEnd,
      payloadHash: firstPlan.segments[0].payloadHash,
      success: true,
      externalId: 'keg-101',
    });
    expect(rec1.summary.status).toBe('perlu_kirim_ulang');

    const rec2Fail = await service.recordReceipt({
      aktivitasId: 'akt-1',
      pegawaiId: 'peg-1',
      segmentStart: firstPlan.segments[1].segmentStart,
      segmentEnd: firstPlan.segments[1].segmentEnd,
      payloadHash: firstPlan.segments[1].payloadHash,
      success: false,
      errorMessage: 'Koneksi KIPAPP terputus',
    });
    expect(rec2Fail.summary.status).toBe('perlu_kirim_ulang');

    // 3. Prepare ulang (retry) → segmen 1 skip, segmen 2 create
    const retryPlan = await service.prepare({ aktivitasId: 'akt-1', pegawaiId: 'peg-1' });
    expect(retryPlan.status).toBe('perlu_kirim_ulang');
    expect(retryPlan.segments[0]).toMatchObject({ action: 'skip', externalId: 'keg-101' });
    expect(retryPlan.segments[1]).toMatchObject({ action: 'create', externalId: null });

    // 4. Segmen 2 berhasil → status berubah menjadi terkirim
    const rec2Ok = await service.recordReceipt({
      aktivitasId: 'akt-1',
      pegawaiId: 'peg-1',
      segmentStart: retryPlan.segments[1].segmentStart,
      segmentEnd: retryPlan.segments[1].segmentEnd,
      payloadHash: retryPlan.segments[1].payloadHash,
      success: true,
      externalId: 'keg-102',
    });
    expect(rec2Ok.summary.status).toBe('terkirim');

    // 5. Konten aktivitas diubah setelah terkirim → status perlu_kirim_ulang dan action update (PUT)
    fake.setAktivitas(makeEligibleAktivitas({ name: 'Pengolahan Susenas Revisi' }));
    const editedPlan = await service.prepare({ aktivitasId: 'akt-1', pegawaiId: 'peg-1' });
    expect(editedPlan.status).toBe('perlu_kirim_ulang');
    expect(editedPlan.segments[0]).toMatchObject({ action: 'update', externalId: 'keg-101' });
    expect(editedPlan.segments[1]).toMatchObject({ action: 'update', externalId: 'keg-102' });
  });

  it('menolak aktivitas yang tidak ditemukan, milik orang lain, atau tidak layak', async () => {
    const missing = createFakePrisma(null);
    const serviceMissing = createKipappKirimService({
      prisma: missing.prisma,
      appBaseUrl: 'https://kinara.bps.go.id',
    });
    await expect(serviceMissing.prepare({ aktivitasId: 'missing', pegawaiId: 'peg-1' })).rejects.toThrow(
      NotFoundError,
    );

    const otherOwner = createFakePrisma(makeEligibleAktivitas());
    const serviceOther = createKipappKirimService({
      prisma: otherOwner.prisma,
      appBaseUrl: 'https://kinara.bps.go.id',
    });
    await expect(serviceOther.prepare({ aktivitasId: 'akt-1', pegawaiId: 'peg-lain' })).rejects.toThrow(
      AuthorizationError,
    );

    const notDone = createFakePrisma(makeEligibleAktivitas({ status: 'REVIEW' }));
    const serviceNotDone = createKipappKirimService({
      prisma: notDone.prisma,
      appBaseUrl: 'https://kinara.bps.go.id',
    });
    await expect(serviceNotDone.prepare({ aktivitasId: 'akt-1', pegawaiId: 'peg-1' })).rejects.toThrow(
      ValidationError,
    );
  });

  it('summarizeForAktivitasList mengembalikan ringkasan status dan flag hasLocalOnlyEvidence', async () => {
    const fake = createFakePrisma(
      makeEligibleAktivitas({
        lampiran: [{ status: 'APPROVED', deletedAt: null, url: null, filePath: 'peg-1/laporan.pdf' }],
      }),
    );
    const service = createKipappKirimService({
      prisma: fake.prisma,
      appBaseUrl: 'https://kinara.bps.go.id',
    });

    const summaryMap = await service.summarizeForAktivitasList(['akt-1'], 'peg-1');
    expect(summaryMap.get('akt-1')).toEqual({
      eligible: true,
      ineligibilityReason: null,
      status: 'belum_dikirim',
      hasLocalOnlyEvidence: true,
      totalSegments: 2,
      sentSegments: 0,
    });
  });
});
