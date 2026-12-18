/**
 * Impor tim_matriks membuka dan mengakhiri keanggotaan (issue #53).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { buildM1Graph, seedM1Graph, releaseM1Periodes } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const graph = buildM1Graph();

describe('impor tim_matriks membuka dan mengakhiri keanggotaan', () => {
  beforeAll(async () => {
    await seedM1Graph(prisma, graph);
  });
  afterAll(async () => {
    await releaseM1Periodes(prisma);
    await prisma.$disconnect();
  });

  it('anggota baru di daftar mendapat keanggotaan KIPAPP; MANUAL di daftar berubah sumber; KIPAPP di luar daftar diakhiri; MANUAL di luar daftar dibiarkan; catatan tidak diubah', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    const keep = graph.timMatriks[0].anggota[0];
    const drop = graph.timMatriks[0].anggota[1];
    const keepPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: keep.pegawaiid } });
    const dropPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { kipappPegawaiId: drop.pegawaiid } });
    const extraNip = `1991${graph.ids.tim1}`.padEnd(18, '0').slice(0, 18);
    await seedMenaraEmployees(prisma, [{ pegawaiid: `${graph.ids.tim1}99`, nipbaru: extraNip, nama: `Manual Uji ${graph.ids.tim1}` }]);
    const extraPegawai = await prisma.pegawai.findUniqueOrThrow({ where: { nip: extraNip } });

    await prisma.anggotaTim.updateMany({
      where: { timId: tim.id, pegawaiId: keepPegawai.id, deletedAt: null },
      data: { sumber: 'MANUAL', catatan: 'catatan lapangan' },
    });
    await addTeamMembership(prisma, { timId: tim.id, pegawaiId: extraPegawai.id, sumber: 'MANUAL' });

    const run = await runEntries(
      prisma,
      timMatriksHandler,
      [{ ...graph.timMatriks[0], anggota: [keep] }],
      noFence,
    );
    expect(run.status).toBe('OK');
    expect(run.counters.updated).toBeGreaterThanOrEqual(1);

    const keepRow = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: tim.id, pegawaiId: keepPegawai.id, deletedAt: null },
    });
    expect(keepRow).toMatchObject({ sumber: 'KIPAPP', status: 'SESUAI', catatan: 'catatan lapangan' });

    const dropped = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: tim.id, pegawaiId: dropPegawai.id },
      orderBy: { createdAt: 'desc' },
    });
    expect(dropped.deletedAt).not.toBeNull();
    expect(dropped.tanggalSelesai).not.toBeNull();
    expect(dropped.sumber).toBe('KIPAPP');

    const manual = await prisma.anggotaTim.findFirstOrThrow({
      where: { timId: tim.id, pegawaiId: extraPegawai.id, deletedAt: null },
    });
    expect(manual.sumber).toBe('MANUAL');

    const again = await runEntries(
      prisma,
      timMatriksHandler,
      [{ ...graph.timMatriks[0], anggota: [keep] }],
      noFence,
    );
    expect(again.counters.inserted).toBe(0);
    expect(again.counters.updated).toBe(0);
  });

  it('daftar anggota kosong tidak mengakhiri siapa pun dan muncul sebagai peringatan', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 } });
    const before = await prisma.anggotaTim.findMany({ where: { timId: tim.id, deletedAt: null } });
    expect(before.length).toBeGreaterThan(0);

    const run = await runEntries(
      prisma,
      timMatriksHandler,
      [{ ...graph.timMatriks[1], anggota: [] }],
      noFence,
    );
    expect(run.status).toBe('OK');
    expect(run.warnings?.some((w) => /kosong/i.test(w))).toBe(true);

    const after = await prisma.anggotaTim.findMany({ where: { timId: tim.id, deletedAt: null } });
    expect(after).toHaveLength(before.length);
  });
});
