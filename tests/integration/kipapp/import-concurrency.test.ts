import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ConflictError } from '@/application/errors/ConflictError';
import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';
import { KIPAPP_LEASE_TTL_MS } from '@/application/services/kipapp/kipapp-raw-lease';
import { seedWilayahKaltara } from '../../../prisma/seeds/wilayah-kaltara';
import { buildM1Graph, releaseM1Periodes, seedM1Graph } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const service = createKipappImportService({ prisma, invalidateCaches: async () => undefined });

describe('impor KIPAPP oleh beberapa orang', () => {
  beforeAll(async () => { await seedWilayahKaltara(prisma); });
  afterAll(async () => { await releaseM1Periodes(prisma); await prisma.$disconnect(); });

  // Diulang karena balapan tidak selalu muncul pada percobaan pertama.
  it.each([1, 2, 3, 4])('impor pertama yang bersamaan sama-sama berhasil tanpa baris ganda (putaran %i)', async () => {
    const graph = buildM1Graph();
    await seedMenaraEmployees(prisma, graph.pegawai);
    const rows = [0, 1, 2].map((i) => graph.rkRow({ rkproyekid: `${graph.prefix}70${i}`, pegawai: i }));
    const scopes = [['tim_matriks', graph.timMatriks], ['proyek', graph.proyek], ['rk_proyek', rows]] as const;

    for (const [scope, full] of scopes) {
      const payload: unknown[] = [...full];
      const run = (who: string, entries: unknown[]) =>
        service.importPayload({ scope, source: 'extension', externalKey: `${graph.prefix}:${who}`, payload: entries });
      const results = await Promise.all([
        run('kepala', payload),
        run('umum', [...payload].reverse()),
        run('ketua', payload.slice(0, 1)),
      ]);
      expect(results.map((r) => [r.status, r.errorDetails])).toEqual([['OK', []], ['OK', []], ['OK', []]]);
    }

    const timIds = [graph.ids.tim1, graph.ids.tim2];
    expect({
      tim: await prisma.tim.count({ where: { kipappTimId: { in: timIds } } }),
      anggota: await prisma.anggotaTim.count({ where: { tim: { kipappTimId: { in: timIds } } } }),
      proyek: await prisma.proyek.count({ where: { kipappProyekId: { in: [graph.ids.proyek1, graph.ids.proyek2] } } }),
      rk: await prisma.anggotaRKAnggota.count({ where: { kipappRkId: { startsWith: `${graph.prefix}70` } } }),
    }).toEqual({ tim: 2, anggota: 6, proyek: 2, rk: 3 });
  });

  it('proses ulang data lama ditolak bila tim yang sama sudah punya impor lebih baru', async () => {
    const graph = buildM1Graph();
    await seedM1Graph(prisma, graph);
    const [tim, timLain] = graph.timMatriks;
    const run = (who: string, payload: unknown[]) =>
      service.importPayload({ scope: 'tim_matriks', source: 'extension', externalKey: `${graph.prefix}:${who}`, payload });
    const anggotaAktif = async () =>
      (await prisma.anggotaTim.findMany({
        where: { tim: { kipappTimId: graph.ids.tim1 }, deletedAt: null },
        select: { pegawai: { select: { nip: true } } },
        orderBy: { pegawai: { nip: 'asc' } },
      })).map((a) => a.pegawai.nip);

    // Impor satker oleh Bagian Umum, lalu ketua tim mengimpor susunan yang lebih baru.
    const lama = await run('satker', [{ ...tim, anggota: tim.anggota.slice(0, 2) }]);
    const punyaTimLain = await run('tim-lain', [timLain]);
    const baru = await run('ketua', [{ ...tim, namatim: 'Nama Terbaru', anggota: [tim.anggota[0], tim.anggota[2]] }]);
    const sesudahBaru = await anggotaAktif();
    expect(sesudahBaru).toEqual([graph.pegawai[0].nipbaru, graph.pegawai[2].nipbaru]);

    await expect(service.reprocess(lama.rawPayloadId)).rejects.toBeInstanceOf(ConflictError);
    expect(await anggotaAktif()).toEqual(sesudahBaru);
    expect((await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } })).name).toBe('Nama Terbaru');
    // Penolakan tidak boleh meninggalkan raw terkunci atau mengubah riwayatnya.
    expect(await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: lama.rawPayloadId } })).toMatchObject({ processStatus: 'OK', leaseToken: null });

    expect((await service.reprocess(baru.rawPayloadId)).status).toBe('OK');
    expect((await service.reprocess(punyaTimLain.rawPayloadId)).status).toBe('OK');
  });

  it.each(['tim_matriks', 'proyek', 'rk_proyek'] as const)('%s: proses ulang ditolak selama ada impor lebih baru yang selesai, berjalan, atau terputus', async (scope) => {
    const graph = buildM1Graph();
    await seedM1Graph(prisma, graph);
    const isi = {
      tim_matriks: [graph.timMatriks[0]],
      proyek: [graph.proyek[0]],
      rk_proyek: [graph.rkRow({ rkproyekid: `${graph.prefix}801`, pegawai: 0 })],
    }[scope];
    const run = (who: string) => service.importPayload({ scope, source: 'extension', externalKey: `${graph.prefix}:${who}`, payload: isi });
    const lama = await run('satker');
    const baru = await run('ketua');
    const semula = await prisma.kipappRawPayload.findUniqueOrThrow({ where: { id: baru.rawPayloadId } });
    // Lease diperpanjang tiap entri, jadi aktivitas terakhir = akhir lease dikurangi masa berlakunya.
    const leaseSesudah = (ms: number) => new Date(semula.processedAt!.getTime() + KIPAPP_LEASE_TTL_MS + ms);

    for (const keadaan of [
      {},
      { processStatus: 'ERROR' },
      // Berjalan atau terputus; waktu terima raw yang dipakai ulang jauh lebih tua dan tidak boleh menentukan.
      { processStatus: 'PROCESSING', processedAt: null, leaseExpiresAt: leaseSesudah(1), receivedAt: new Date(0) },
    ]) {
      await prisma.kipappRawPayload.update({
        where: { id: baru.rawPayloadId },
        data: { processStatus: 'OK', processedAt: semula.processedAt, leaseExpiresAt: null, ...keadaan },
      });
      await expect(service.reprocess(lama.rawPayloadId)).rejects.toBeInstanceOf(ConflictError);
    }

    // Terputus sebelum raw lama selesai diproses: raw lama itulah yang terbaru.
    await prisma.kipappRawPayload.update({
      where: { id: baru.rawPayloadId },
      data: { processStatus: 'PROCESSING', processedAt: null, leaseExpiresAt: leaseSesudah(-60_000) },
    });
    expect((await service.reprocess(lama.rawPayloadId)).status).toBe('OK');
  });

  it('data lama yang diimpor lagi dari KIPAPP menjadi yang terbaru, jadi boleh diproses ulang', async () => {
    const graph = buildM1Graph();
    await seedM1Graph(prisma, graph);
    const input = { scope: 'tim_matriks' as const, source: 'extension', externalKey: graph.prefix };
    const a = await service.importPayload({ ...input, payload: [graph.timMatriks[0]] });
    const b = await service.importPayload({ ...input, payload: [{ ...graph.timMatriks[0], namatim: 'Nama B' }] });
    expect(await service.importPayload({ ...input, payload: [graph.timMatriks[0]] })).toMatchObject({ reused: true, rawPayloadId: a.rawPayloadId });

    expect((await service.reprocess(a.rawPayloadId)).status).toBe('OK');
    await expect(service.reprocess(b.rawPayloadId)).rejects.toBeInstanceOf(ConflictError);
  });
});
