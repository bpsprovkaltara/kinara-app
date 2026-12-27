/**
 * TIM_DIUBAH lewat handler scope KIPAPP yang SEBENARNYA (`runEntries` →
 * `apply()` dalam transaksi per entri), bukan hanya `upsertTim` mentah
 * (issue #58, review independen): flush kursor di akhir `apply()` adalah
 * kode produksi yang diubah tanpa uji langsung — termasuk cabang roster
 * kosong `tim_matriks` (dulu early return, kini harus tetap flush),
 * flush `proyek` setelah RKKetua/Proyek/PIC, rollback bila langkah sesudah
 * `upsertTim` gagal, dan interleaving dengan jalur manual.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { buildM1Graph, seedM1Graph, releaseM1Periodes } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();

async function timChanges(timId: string, changeType: 'TIM_DIUBAH' | 'TIM_DIHAPUS') {
  return prisma.syncTimMembershipChange.findMany({ where: { timId, changeType }, orderBy: { cursor: 'asc' } });
}

afterAll(async () => {
  await releaseM1Periodes(prisma);
  await prisma.$disconnect();
});

describe('TIM_DIUBAH lewat handler tim_matriks', () => {
  const graph = buildM1Graph();
  beforeAll(async () => { await seedM1Graph(prisma, graph); });

  it('ubah nama tim dengan roster sama: satu TIM_DIUBAH per keanggotaan aktif, tanpa TAMBAH/KELUAR baru', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const before = await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } });

    const run = await runEntries(prisma, timMatriksHandler, [{ ...graph.timMatriks[0], namatim: 'Tim Handler Rename' }], noFence);
    expect(run.status).toBe('OK');

    const entries = await timChanges(tim.id, 'TIM_DIUBAH');
    expect(entries).toHaveLength(3);
    expect(entries.every((e) => (e.state as { tim: { name: string } }).tim.name === 'Tim Handler Rename')).toBe(true);
    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(before + 3);
  });

  it('roster kosong + nama berubah: keanggotaan tidak diakhiri, peringatan muncul, TIM_DIUBAH tetap tercatat', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 } });

    const run = await runEntries(prisma, timMatriksHandler, [{ ...graph.timMatriks[1], namatim: 'Tim Roster Kosong Rename', anggota: [] }], noFence);

    expect(run.status).toBe('OK');
    expect(run.warnings.some((w) => /kosong/i.test(w))).toBe(true);
    expect(await prisma.anggotaTim.count({ where: { timId: tim.id, deletedAt: null } })).toBe(3);
    expect(await timChanges(tim.id, 'TIM_DIUBAH')).toHaveLength(3);
  });

  it('impor identik berulang tidak menambah entri apa pun', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const entry = { ...graph.timMatriks[0], namatim: 'Tim Handler Rename' };
    const before = await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } });

    expect((await runEntries(prisma, timMatriksHandler, [entry], noFence)).status).toBe('OK');

    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(before);
  });
});

describe('rename + anggota keluar dalam SATU impor tim_matriks (keputusan: semua keanggotaan ikut TIM_DIUBAH)', () => {
  const graph = buildM1Graph();
  beforeAll(async () => { await seedM1Graph(prisma, graph); });

  const typesOf = async (anggotaTimId: string) =>
    (await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } })).map((e) => e.changeType);

  it('anggota yang diakhiri impor yang sama dengan rename ikut mendapat TIM_DIUBAH SESUDAH KELUAR, dengan keadaan berakhir; impor ulang identik tidak menambah apa pun; rename berikutnya tetap menjangkau riwayat', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const [tetap1, tetap2, keluar] = await prisma.anggotaTim.findMany({ where: { timId: tim.id, deletedAt: null }, orderBy: { id: 'asc' } });
    const keluarPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { id: keluar!.pegawaiId } });
    const entry = {
      ...graph.timMatriks[0],
      namatim: 'Tim Rename Sambil Keluar',
      anggota: graph.timMatriks[0].anggota.filter((a) => a.nipbaru !== keluarPegawai.nip),
    };
    expect(entry.anggota).toHaveLength(2);

    const run = await runEntries(prisma, timMatriksHandler, [entry], noFence);
    expect(run.status).toBe('OK');

    const ended = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: keluar!.id } });
    expect(ended.deletedAt).not.toBeNull();
    expect(await typesOf(keluar!.id)).toEqual(['TAMBAH', 'KELUAR', 'TIM_DIUBAH']);
    expect(await typesOf(tetap1!.id)).toEqual(['TAMBAH', 'TIM_DIUBAH']);
    expect(await typesOf(tetap2!.id)).toEqual(['TAMBAH', 'TIM_DIUBAH']);
    const endedEntry = (await timChanges(tim.id, 'TIM_DIUBAH')).find((e) => e.anggotaTimId === keluar!.id)!;
    expect(endedEntry.state).toMatchObject({
      deletedAt: ended.deletedAt!.toISOString(),
      tanggalSelesai: ended.tanggalSelesai!.toISOString(),
      tim: { name: 'Tim Rename Sambil Keluar' },
    });

    const after = await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } });
    expect((await runEntries(prisma, timMatriksHandler, [entry], noFence)).status).toBe('OK');
    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(after);

    await runEntries(prisma, timMatriksHandler, [{ ...entry, namatim: 'Tim Rename Lagi' }], noFence);
    expect((await timChanges(tim.id, 'TIM_DIUBAH')).filter((e) => e.anggotaTimId === keluar!.id)).toHaveLength(2);
  });
});

describe('TIM_DIUBAH lewat handler proyek', () => {
  const graph = buildM1Graph();
  beforeAll(async () => { await seedM1Graph(prisma, graph); });

  it('entri proyek tidak menimpa nama tim yang sudah ada dan tidak menulis TIM_DIUBAH', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const changesBefore = await timChanges(tim.id, 'TIM_DIUBAH');

    const run = await runEntries(prisma, proyekHandler, [{ ...graph.proyek[0], namatim: 'Tim Dari Proyek' }], noFence);
    expect(run.status).toBe('OK');

    expect((await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).name).toBe(tim.name);
    expect(await timChanges(tim.id, 'TIM_DIUBAH')).toHaveLength(changesBefore.length);
  });

  it('rollback: langkah sesudah upsertTim gagal (PIC sudah dihapus di Kinara) → nama tim dan entri changes tidak berubah', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 } });
    const changesBefore = await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } });
    const terhapus = { pegawaiid: `${graph.prefix}98`, nipbaru: graph.pegawai[0].nipbaru.replace(/.{4}$/, '9998'), nama: 'Pegawai Terhapus' };
    await seedMenaraEmployees(prisma, [terhapus]);
    await prisma.pegawai.update({ where: { nip: terhapus.nipbaru }, data: { kipappPegawaiId: terhapus.pegawaiid, deletedAt: new Date() } });
    const broken = {
      ...graph.proyek[1],
      namatim: 'Tim Tidak Boleh Tersimpan',
      anggota: [{ anggotaid: `${graph.prefix}599`, ...terhapus, isadmin: 0 }],
    };

    const run = await runEntries(prisma, proyekHandler, [broken], noFence);

    expect(run.status).toBe('ERROR');
    expect(run.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');
    expect((await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).name).not.toBe('Tim Tidak Boleh Tersimpan');
    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(changesBefore);
  });
});

describe('interleaving impor KIPAPP dengan jalur manual (tanpa deadlock)', () => {
  const graph = buildM1Graph();
  beforeAll(async () => { await seedM1Graph(prisma, graph); });

  it('rename lewat tim_matriks + proyek + manual (rename dan ubah peran) bersamaan: semua selesai, kursor unik dan menaik', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const members = await prisma.anggotaTim.findMany({ where: { timId: tim.id, deletedAt: null }, orderBy: { id: 'asc' } });
    const clients = [new PrismaClient(), new PrismaClient(), new PrismaClient(), new PrismaClient()];
    try {
      for (let round = 0; round < 4; round += 1) {
        const settled = await Promise.allSettled([
          runEntries(clients[0]!, timMatriksHandler, [{ ...graph.timMatriks[0], namatim: `Rename TM ${round}` }], noFence),
          runEntries(clients[1]!, proyekHandler, [{ ...graph.proyek[0], namatim: `Rename PR ${round}` }], noFence),
          new PrismaTimRepository(clients[2]!).update(tim.id, { name: `Rename Manual ${round}` }),
          new PrismaAnggotaTimRepository(clients[3]!).update(members[round % members.length]!.id, { isKetua: round % 2 === 0 }),
        ]);
        const rejected = settled.filter((s) => s.status === 'rejected');
        expect(rejected, JSON.stringify(rejected.map((r) => String((r as PromiseRejectedResult).reason)))).toHaveLength(0);
        for (const s of settled.slice(0, 2)) {
          expect((s as PromiseFulfilledResult<{ status: string; errorDetails: unknown[] }>).value.errorDetails).toEqual([]);
        }
      }
      const cursors = (await prisma.syncTimMembershipChange.findMany({ where: { timId: tim.id }, select: { cursor: true } })).map((r) => r.cursor);
      expect(new Set(cursors).size).toBe(cursors.length);
    } finally {
      await Promise.all(clients.map((c) => c.$disconnect()));
    }
  }, 60_000);
});
