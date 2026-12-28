/**
 * Impor `tim_matriks` mencatat perubahan keanggotaan ke feed changes Sync
 * API (issue #57, AC1-AC3). Entri impor dan catatan perubahannya ditulis di
 * dalam transaksi entri tim yang sama (AC2): proses `runEntries` membungkus
 * `apply()` satu tim dalam satu `prisma.$transaction()` (lihat
 * `kipapp-entry.ts`), sehingga uji ini cukup membuktikan entri changes
 * muncul setelah commit `runEntries`, tanpa perlu membongkar transaksinya.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { buildM1Graph, seedM1Graph, releaseM1Periodes } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const graph = buildM1Graph();

describe('impor tim_matriks mencatat perubahan keanggotaan di feed changes (issue #57)', () => {
  beforeAll(async () => {
    await seedM1Graph(prisma, graph);
  });
  afterAll(async () => {
    await releaseM1Periodes(prisma);
    await prisma.$disconnect();
  });

  it('AC1: berubah sumber dan berubah peran oleh impor masing-masing muncul sebagai entri UBAH_PERAN; diakhiri muncul sebagai KELUAR', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const keep = graph.timMatriks[0].anggota[0]; // ketua saat ini (isketua=1 di seed awal)
    const drop = graph.timMatriks[0].anggota[1];
    const promote = graph.timMatriks[0].anggota[2];
    const keepPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: keep.pegawaiid } });
    const dropPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: drop.pegawaiid } });
    const promotePegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: promote.pegawaiid } });

    // `keep` disimulasikan sebagai anggota MANUAL sebelum diimpor ulang KIPAPP → "berubah sumber".
    await prisma.anggotaTim.updateMany({
      where: { timId: tim.id, pegawaiId: keepPegawai.id, deletedAt: null },
      data: { sumber: 'MANUAL' },
    });

    // `drop` dihilangkan dari daftar (diakhiri); peran ketua dipindah dari `keep` ke `promote`
    // (role changed) sekaligus `keep` disegarkan kembali jadi KIPAPP (source adopted).
    const run = await runEntries(
      prisma,
      timMatriksHandler,
      [{ ...graph.timMatriks[0], anggota: [{ ...keep, isketua: 0 }, { ...promote, isketua: 1 }] }],
      noFence,
    );
    expect(run.status).toBe('OK');

    const dropped = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: tim.id, pegawaiId: dropPegawai.id },
      orderBy: { createdAt: 'desc' },
    });
    expect(dropped.deletedAt).not.toBeNull();

    const keepRow = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: tim.id, pegawaiId: keepPegawai.id, deletedAt: null },
    });
    expect(keepRow.sumber).toBe('KIPAPP');

    const promoteRow = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: tim.id, pegawaiId: promotePegawai.id, deletedAt: null },
    });
    expect(promoteRow.isKetua).toBe(true);

    const changesForKeep = await prisma.syncTimMembershipChange.findMany({
      where: { anggotaTimId: keepRow.id },
      orderBy: { cursor: 'asc' },
    });
    expect(changesForKeep.map((c) => c.changeType)).toContain('UBAH_PERAN');
    expect(changesForKeep.at(-1)?.state).toMatchObject({ sumber: 'KIPAPP' });

    const changesForDrop = await prisma.syncTimMembershipChange.findMany({
      where: { anggotaTimId: dropped.id },
      orderBy: { cursor: 'asc' },
    });
    expect(changesForDrop.map((c) => c.changeType)).toContain('KELUAR');
    expect(changesForDrop.at(-1)?.state).toMatchObject({ deletedAt: expect.any(String) });

    const changesForPromote = await prisma.syncTimMembershipChange.findMany({
      where: { anggotaTimId: promoteRow.id },
      orderBy: { cursor: 'asc' },
    });
    expect(changesForPromote.map((c) => c.changeType)).toContain('UBAH_PERAN');
    expect(changesForPromote.at(-1)?.state).toMatchObject({ isKetua: true });
  });

  it('AC1 (dibuka): anggota baru dari impor muncul sebagai entri TAMBAH', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 } });
    const existingAnggota = graph.timMatriks[1].anggota;
    const nip = `1993${graph.ids.tim2}`.padEnd(18, '0').slice(0, 18);
    const kipappPegawaiId = `${graph.ids.tim2}97`;
    await seedMenaraEmployees(prisma, [{ pegawaiid: kipappPegawaiId, nipbaru: nip, nama: `Baru Uji ${graph.ids.tim2}` }]);
    const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip } });

    const run = await runEntries(
      prisma,
      timMatriksHandler,
      [{ ...graph.timMatriks[1], anggota: [...existingAnggota, { pegawaiid: kipappPegawaiId, nipbaru: nip, nama: `Baru Uji ${graph.ids.tim2}`, isketua: 0, rencanakinerja: [] }] }],
      noFence,
    );
    expect(run.status).toBe('OK');

    const row = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: tim.id, pegawaiId: pegawai.id, deletedAt: null } });
    const changes = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: row.id } });
    expect(changes).toHaveLength(1);
    expect(changes[0].changeType).toBe('TAMBAH');
    expect(changes[0].state).toMatchObject({ pegawaiId: pegawai.id, timId: tim.id, isKetua: false, sumber: 'KIPAPP' });
  });

  it('AC2: entri changes satu anggota ikut rollback bila anggota lain dalam unit tim yang sama gagal', async () => {
    const freshTimId = `${graph.prefix}88`;
    const validNip = `1994${graph.ids.tim1}`.padEnd(18, '0').slice(0, 18);
    const validKipappId = `${graph.ids.tim1}96`;
    await seedMenaraEmployees(prisma, [{ pegawaiid: validKipappId, nipbaru: validNip, nama: `Valid Uji ${graph.ids.tim1}` }]);
    const validPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip: validNip } });
    const terhapus = { pegawaiid: `${freshTimId}97`, nipbaru: `1995${graph.ids.tim1}`.padEnd(18, '0').slice(0, 18), nama: `Terhapus Uji ${graph.ids.tim1}` };
    await seedMenaraEmployees(prisma, [terhapus]);
    await prisma.pegawai.update({ where: { nip: terhapus.nipbaru }, data: { kipappPegawaiId: terhapus.pegawaiid, deletedAt: new Date() } });

    // Satu unit tim_matriks = satu transaksi (AC2). Anggota pertama valid (akan menulis
    // membership + entri TAMBAH); anggota kedua sudah dihapus di Kinara sehingga
    // SELURUH transaksi unit ini — termasuk tim dan entri anggota pertama — harus rollback.
    const run = await runEntries(
      prisma,
      timMatriksHandler,
      [{
        ...graph.timMatriks[0],
        timkerjaid: freshTimId,
        namatim: `Tim Rollback Uji ${freshTimId}`,
        anggota: [
          { pegawaiid: validKipappId, nipbaru: validNip, nama: `Valid Uji ${graph.ids.tim1}`, isketua: 1, rencanakinerja: [] },
          { ...terhapus, isketua: 0, rencanakinerja: [] },
        ],
      }],
      noFence,
    );
    expect(run.status).toBe('ERROR');
    expect(run.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');

    const timAfter = await prisma.tim.findUnique({ where: { kipappTimId: freshTimId } });
    expect(timAfter).toBeNull();

    const membership = await prisma.anggotaTim.findFirst({ where: { pegawaiId: validPegawai.id } });
    expect(membership).toBeNull();

    const changes = await prisma.syncTimMembershipChange.findMany({ where: { pegawaiId: validPegawai.id } });
    expect(changes).toHaveLength(0);
  });

  it('AC3: impor ulang tanpa perubahan tidak menambah entri changes', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const current = await prisma.anggotaTim.findMany({ where: { timId: tim.id, deletedAt: null } });
    const anggotaIds = current.map((a) => a.id);
    const before = await prisma.syncTimMembershipChange.count({ where: { anggotaTimId: { in: anggotaIds } } });

    const anggotaPayload = await Promise.all(current.map(async (row) => {
      const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { id: row.pegawaiId } });
      return { pegawaiid: pegawai.kipappPegawaiId!, nipbaru: pegawai.nip, nama: pegawai.namaLengkap, isketua: row.isKetua ? 1 : 0, rencanakinerja: [] };
    }));

    const run = await runEntries(
      prisma,
      timMatriksHandler,
      [{ ...graph.timMatriks[0], anggota: anggotaPayload }],
      noFence,
    );
    expect(run.status).toBe('OK');
    expect(run.counters.updated).toBe(0);
    expect(run.counters.inserted).toBe(0);

    const after = await prisma.syncTimMembershipChange.count({ where: { anggotaTimId: { in: anggotaIds } } });
    expect(after).toBe(before);
  });
});
