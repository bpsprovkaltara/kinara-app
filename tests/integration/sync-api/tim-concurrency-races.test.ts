/**
 * Balapan konkuren pada pintu tulis TIM (issue #58, temuan review independen).
 * Semua uji memakai dua koneksi database nyata dan gerbang eksplisit supaya
 * interleaving-nya deterministik — tanpa `sleep` tetap (TESTING.md §0.4).
 * Pembuktian "B berhenti menunggu lock A" memakai `pg_stat_activity`
 * (`tests/utils/pg-lock-wait.ts`).
 *
 * Aturan lock global yang diuji: baris `tim` → baris `anggota_tim` → kursor
 * (`sync_tim_membership_change_cursor`). Pintu tulis yang menyentuh tim
 * mengunci baris `tim` SEBELUM membaca keadaan tim atau menulis keanggotaan.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { addTeamMembership, removeTeamMembership } from '@/application/services/team-membership-writer';
import { backfillTimMembershipChanges } from '@/application/services/sync-api/tim-membership-change-backfill';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { createTestPegawai, createTestPeriode, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createGate, settledOrBlocked } from '../../utils/pg-lock-wait';
import { buildM1Graph, releaseM1Periodes, seedM1Graph } from '../kipapp/m1-graph';
import { seedMenaraEmployees } from '../kipapp/seed-menara-employees';

const prisma = new PrismaClient();

afterAll(async () => {
  await releaseM1Periodes(prisma);
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

/**
 * Klien yang MENAHAN satu operasi model (`model.operation`) di gerbang: operasi itu
 * baru dikirim ke database setelah `gate` dibuka. Menyisipkan jeda deterministik
 * di tengah transaksi produksi tanpa mengubah kode produksi.
 */
function holdAt(client: PrismaClient, model: 'tim' | 'anggotaTim' | 'syncTimMembershipChange', operation: 'update' | 'create', onReached: () => void, gate: Promise<void>): PrismaClient {
  return client.$extends({
    query: {
      [model]: {
        [operation]: async ({ args, query }: { args: unknown; query: (a: unknown) => Promise<unknown> }) => {
          onReached();
          await gate;
          return query(args);
        },
      },
    },
  } as never) as unknown as PrismaClient;
}

async function eventTypes(anggotaTimId: string) {
  const rows = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } });
  return rows;
}

describe('PrismaTimRepository.update: baca-sebelum-tulis dikunci (balapan rename)', () => {
  it('rename B commit di tengah rename A (A mengembalikan nama awal): keadaan terakhir di feed = nama di database', async () => {
    const unit = await createTestUnitKerja(prisma);
    const periode = await createTestPeriode(prisma);
    const awal = `Tim Awal ${randomUUID()}`;
    const tim = await createTestTim(prisma, { name: awal, unitKerjaId: unit.id, periodeId: periode.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    const prismaA = new PrismaClient();
    const prismaB = new PrismaClient();
    try {
      const reachedA = createGate();
      const releaseA = createGate();
      // A: "rename" ke nama yang SAMA dengan yang dibacanya (no-op menurut A) — bacaan `before` A sudah terjadi saat tertahan.
      const renameA = new PrismaTimRepository(holdAt(prismaA, 'tim', 'update', reachedA.open, releaseA.opened)).update(tim.id, { name: awal });
      await reachedA.opened;

      const renameB = new PrismaTimRepository(prismaB).update(tim.id, { name: `Tim Diubah B ${randomUUID()}` });
      await settledOrBlocked(prisma, renameB);
      releaseA.open();
      await Promise.all([renameA, renameB]);

      const finalName = (await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).name;
      const last = (await eventTypes(membership.id)).at(-1);
      expect(last, 'perubahan nama harus meninggalkan entri untuk keanggotaan').toBeDefined();
      expect((last!.state as { tim: { name: string } }).tim.name).toBe(finalName);
    } finally {
      await prismaA.$disconnect();
      await prismaB.$disconnect();
    }
  }, 30_000);
});

describe('impor KIPAPP tim_matriks vs hapus tim (upsertTim tanpa perubahan wajib mengunci tim)', () => {
  const graph = buildM1Graph();

  it('hapus tim saat impor sedang menambah anggota baru: anggota baru berakhir dengan TIM_DIHAPUS, bukan TAMBAH sesudah hapus', async () => {
    await seedM1Graph(prisma, graph);
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const extra = { pegawaiid: `${graph.prefix}43`, nipbaru: `1990${graph.prefix.padStart(10, '0')}0003`, nama: `Pegawai Tambahan ${graph.prefix}` };
    await seedMenaraEmployees(prisma, [extra]);
    // Nama/unit/periode tim TIDAK berubah → upsertTim no-op; hanya anggota baru yang ditambah.
    const entry = { ...graph.timMatriks[0], anggota: [...graph.timMatriks[0].anggota, { ...extra, isketua: 0, rencanakinerja: [] }] };

    const prismaImport = new PrismaClient();
    const prismaDelete = new PrismaClient();
    try {
      const reachedImport = createGate();
      const releaseImport = createGate();
      const importRun = runEntries(holdAt(prismaImport, 'anggotaTim', 'create', reachedImport.open, releaseImport.opened), timMatriksHandler, [entry], noFence);
      await reachedImport.opened;

      const deleteTim = new PrismaTimRepository(prismaDelete).softDelete(tim.id);
      await settledOrBlocked(prisma, deleteTim);
      releaseImport.open();
      const [run] = await Promise.all([importRun, deleteTim]);

      expect(run.status).toBe('OK');
      const pegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip: extra.nipbaru } });
      const added = await prisma.anggotaTim.findFirstOrThrow({ where: { timId: tim.id, pegawaiId: pegawai.id } });
      const types = (await eventTypes(added.id)).map((e) => e.changeType);
      expect(types.at(-1), `urutan entri anggota baru: ${types.join(',')}`).toBe('TIM_DIHAPUS');
    } finally {
      await prismaImport.$disconnect();
      await prismaDelete.$disconnect();
    }
  }, 60_000);
});

describe('backfill vs hapus tim konkuren', () => {
  it('hapus tim memegang kursor dan belum menulis entri anggota, backfill memproses anggota itu: keduanya selesai (tanpa deadlock) dan entri terakhir = TIM_DIHAPUS', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    // Keanggotaan lama tanpa entri feed (kandidat backfill).
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    const prismaDelete = new PrismaClient();
    const prismaBackfill = new PrismaClient();
    try {
      // Hapus tim berhenti SETELAH mengunci tim + kursor dan membaca anggota aktif, SEBELUM menulis entri anggota.
      // (Entri bertabel FK ke anggota_tim: INSERT mengambil FOR KEY SHARE pada baris anggota.)
      const deleteAtInsert = createGate();
      const releaseDelete = createGate();
      const deleteTim = new PrismaTimRepository(
        holdAt(prismaDelete, 'syncTimMembershipChange', 'create', deleteAtInsert.open, releaseDelete.opened),
      ).softDelete(tim.id);
      await deleteAtInsert.opened;

      const backfill = backfillTimMembershipChanges(prismaBackfill);
      await settledOrBlocked(prisma, backfill);
      releaseDelete.open();
      const outcomes = await Promise.allSettled([deleteTim, backfill]);

      expect(outcomes.map((o) => (o.status === 'rejected' ? String(o.reason) : 'ok'))).toEqual(['ok', 'ok']);
      const types = (await eventTypes(membership.id)).map((e) => e.changeType);
      expect(types.at(-1), `urutan entri: ${types.join(',')}`).toBe('TIM_DIHAPUS');
    } finally {
      await prismaDelete.$disconnect();
      await prismaBackfill.$disconnect();
    }
  }, 30_000);
});

describe('dua penghapus tim konkuren (idempotensi TIM_DIHAPUS, keputusan semua keanggotaan)', () => {
  it('penghapus kedua menunggu kunci tim lalu berhenti tanpa menulis: satu TIM_DIHAPUS per keanggotaan (aktif dan berakhir), deletedAt tim tidak ditimpa', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const [aktif, calonKeluar] = await Promise.all([
      createTestPegawai(prisma, undefined, { unitKerjaId: unit.id }),
      createTestPegawai(prisma, undefined, { unitKerjaId: unit.id }),
    ]);
    const membershipAktif = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: aktif.id });
    const keluar = await removeTeamMembership(
      prisma,
      (await addTeamMembership(prisma, { timId: tim.id, pegawaiId: calonKeluar.id })).id,
    );

    const prismaA = new PrismaClient();
    const prismaB = new PrismaClient();
    try {
      const reachedA = createGate();
      const releaseA = createGate();
      const deleteA = new PrismaTimRepository(holdAt(prismaA, 'syncTimMembershipChange', 'create', reachedA.open, releaseA.opened)).softDelete(tim.id);
      await reachedA.opened;

      const deleteB = new PrismaTimRepository(prismaB).softDelete(tim.id);
      expect(await settledOrBlocked(prisma, deleteB)).toBe('blocked');
      releaseA.open();
      await Promise.all([deleteA, deleteB]);

      for (const id of [membershipAktif.id, keluar.id]) {
        const types = (await eventTypes(id)).map((e) => e.changeType);
        expect(types.filter((t) => t === 'TIM_DIHAPUS'), `entri ${id}: ${types.join(',')}`).toHaveLength(1);
      }
      const deletedAt = (await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).deletedAt!.toISOString();
      const last = (await eventTypes(keluar.id)).at(-1)!;
      expect(last.state).toMatchObject({ deletedAt: keluar.deletedAt!.toISOString(), tim: { deletedAt } });
    } finally {
      await prismaA.$disconnect();
      await prismaB.$disconnect();
    }
  }, 30_000);
});
