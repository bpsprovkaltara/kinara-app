import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { noFence, runEntries } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { buildM1Graph, seedM1Graph } from './m1-graph';

const prisma = new PrismaClient();
const graph = buildM1Graph();

describe('scope tim_matriks & proyek (M1)', () => {
  beforeAll(async () => { await seedM1Graph(prisma, graph); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('graf awal: Tim berlevel, roster+ketua, RK Ketua, Proyek+PIC, tanpa RKAnggota', async () => {
    const tim1 = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 }, include: { anggota: { where: { deletedAt: null } } } });
    expect(tim1).toMatchObject({ name: `Tim Uji ${graph.prefix} L1`, kipappLevel: 1 });
    expect(tim1.anggota).toHaveLength(3);
    expect(tim1.anggota.filter((a) => a.isKetua)).toHaveLength(1);
    const proyek = await prisma.proyek.findUniqueOrThrow({ where: { kipappProyekId: graph.ids.proyek1 }, include: { pics: true, rkAnggota: true, rkKetua: true } });
    expect(proyek.pics).toHaveLength(3);
    expect(proyek.rkAnggota).toHaveLength(0);
    expect(proyek.rkKetua.name).toBe(`RK Ketua Uji ${graph.prefix} 1`);
  });

  it('last-sync-wins: nama & level tim disegarkan, deskripsi lokal tetap; impor identik → skipped', async () => {
    const tim = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim1 } });
    await prisma.tim.update({ where: { id: tim.id }, data: { description: 'catatan lokal' } });
    const changed = [{ ...graph.timMatriks[0], namatim: 'Nama Baru', leveltim: 2 }];
    const run = await runEntries(prisma, timMatriksHandler, changed, noFence);
    expect(run.status).toBe('OK');
    expect(run.counters.updated).toBeGreaterThanOrEqual(1);
    expect(await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } })).toMatchObject({ name: 'Nama Baru', kipappLevel: 2, description: 'catatan lokal' });

    const again = await runEntries(prisma, timMatriksHandler, changed, noFence);
    expect(again.counters).toMatchObject({ inserted: 0, updated: 0, failed: 0 });
  });

  it('pegawai ganda dalam roster satu entri tidak menggagalkan entri', async () => {
    const entry = graph.timMatriks[1];
    const run = await runEntries(prisma, timMatriksHandler, [{ ...entry, anggota: [...entry.anggota, entry.anggota[0]] }], noFence);
    expect(run.status).toBe('OK');
    const tim2 = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: graph.ids.tim2 }, include: { anggota: { where: { deletedAt: null } } } });
    expect(tim2.anggota).toHaveLength(3);
  });

  it('entri invalid dan entri dengan pegawai tak terselesaikan gagal sendiri; entri lain commit (PARTIAL)', async () => {
    const newTimId = `${graph.prefix}19`;
    const unresolved = { ...graph.timMatriks[0], timkerjaid: newTimId, anggota: [{ pegawaiid: `${graph.prefix}49`, nipbaru: '123', nama: 'Tanpa Menara' }] };
    const run = await runEntries(prisma, timMatriksHandler, [{ namatim: 'tanpa id' }, unresolved, graph.timMatriks[1]], noFence);
    expect(run.status).toBe('PARTIAL');
    expect(run.errorDetails.map((d) => [d.entryIndex, d.code])).toEqual([[0, 'VALIDATION_ERROR'], [1, 'PEGAWAI_UNRESOLVED']]);
    // Rollback per entri: Tim dari entri gagal tidak tersisa.
    expect(await prisma.tim.findUnique({ where: { kipappTimId: newTimId } })).toBeNull();
  });

  it('proyek: nama RK Ketua disegarkan dari rencanakinerjaketua; induk berbeda → HIERARCHY_CONFLICT', async () => {
    const renamed = [{ ...graph.proyek[0], rencanakinerjaketua: 'RK Ketua Diperbarui' }];
    expect((await runEntries(prisma, proyekHandler, renamed, noFence)).status).toBe('OK');
    const rkKetua = await prisma.rKKetua.findUniqueOrThrow({ where: { kipappRkKetuaId: graph.ids.rkKetua1 } });
    expect(rkKetua.name).toBe('RK Ketua Diperbarui');

    const moved = [{ ...graph.proyek[0], rkketuaid: graph.ids.rkKetua2, timkerjaid: graph.ids.tim2 }];
    const run = await runEntries(prisma, proyekHandler, moved, noFence);
    expect(run.status).toBe('ERROR');
    expect(run.errorDetails[0].code).toBe('HIERARCHY_CONFLICT');
  });

  it('metadata periode dibaca per entri, bukan disalin dari entri pertama', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const kipappPeriodeId = 700_000 + Math.floor(Math.random() * 100_000);
    const run = await runEntries(prisma, timMatriksHandler, [
      { timkerjaid: `${graph.prefix}17`, namatim: 'Tim periode default', periodeid: 8, tahun: 2026 },
      { timkerjaid: `${graph.prefix}18`, namatim: 'Tim periode lain', periodeid: kipappPeriodeId, tahun: year },
    ], noFence);
    expect(run.status).toBe('OK');
    const first = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: `${graph.prefix}17` }, include: { periode: true } });
    const second = await prisma.tim.findUniqueOrThrow({ where: { kipappTimId: `${graph.prefix}18` }, include: { periode: true } });
    expect(first.periode?.kipappPeriodeId).toBe(8);
    expect(second.periode).toMatchObject({ kipappPeriodeId, year });
  });

  it('proyek tanpa timkerjaid → PARENT_MISSING', async () => {
    const { timkerjaid: _t, ...noTim } = graph.proyek[1];
    const run = await runEntries(prisma, proyekHandler, [noTim], noFence);
    expect(run.errorDetails[0].code).toBe('PARENT_MISSING');
  });

  it('Tim soft-deleted ditolak tanpa membuat pengganti', async () => {
    const extra = buildM1Graph();
    await seedM1Graph(prisma, extra);
    await prisma.tim.update({ where: { kipappTimId: extra.ids.tim1 }, data: { deletedAt: new Date() } });
    const run = await runEntries(prisma, timMatriksHandler, [extra.timMatriks[0]], noFence);
    expect(run.errorDetails[0].code).toBe('KIPAPP_ID_SOFT_DELETED');
    expect(await prisma.tim.count({ where: { kipappTimId: extra.ids.tim1 } })).toBe(1);
  });
});
