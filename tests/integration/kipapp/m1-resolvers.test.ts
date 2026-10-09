import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { emptyEntityCounters } from '@/application/services/kipapp/kipapp-entry';
import { ensureRkKetuaChain, resolvePegawai, resolvePeriode } from '@/application/services/kipapp/kipapp-resolvers';
import { buildM1Graph } from './m1-graph';
import { seedMenaraEmployees } from './seed-menara-employees';

const prisma = new PrismaClient();
const graph = buildM1Graph();
const [linkable, conflicting, tombstoned] = graph.pegawai;

describe('resolver KIPAPP M1', () => {
  beforeAll(async () => {
    await seedMenaraEmployees(prisma, graph.pegawai);
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('menautkan Pegawai Menara lewat NIP tanpa menimpa NIP, role, atau atasan', async () => {
    const before = await prisma.pegawai.findUniqueOrThrow({ where: { nip: linkable.nipbaru } });
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: linkable.pegawaiid, nip: linkable.nipbaru }, c));
    const after = await prisma.pegawai.findUniqueOrThrow({ where: { nip: linkable.nipbaru } });
    expect(after.kipappPegawaiId).toBe(linkable.pegawaiid);
    expect({ nip: after.nip, role: after.role, atasanId: after.atasanId }).toEqual({ nip: before.nip, role: before.role, atasanId: before.atasanId });
    expect(c.updated).toBe(1);

    const again = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: linkable.pegawaiid, nip: linkable.nipbaru }, again));
    expect(again).toEqual({ inserted: 0, updated: 0, skipped: 1 });
  });

  it('menolak NIP yang sudah tertaut ke ID KIPAPP lain', async () => {
    await prisma.pegawai.update({ where: { nip: conflicting.nipbaru }, data: { kipappPegawaiId: `lain-${graph.prefix}` } });
    await expect(
      prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: conflicting.pegawaiid, nip: conflicting.nipbaru }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CONFLICT' });
  });

  it('NIP tidak valid atau belum ada di Menara → PEGAWAI_UNRESOLVED', async () => {
    for (const nip of ['123', `1980${graph.prefix.padStart(10, '0')}9999`]) {
      await expect(
        prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: `x${graph.prefix}`, nip }, emptyEntityCounters())),
      ).rejects.toMatchObject({ code: 'PEGAWAI_UNRESOLVED', message: expect.stringMatching(/sync Menara/) });
    }
  });

  it('ID KIPAPP Pegawai soft-deleted → KIPAPP_ID_SOFT_DELETED', async () => {
    await prisma.pegawai.update({ where: { nip: tombstoned.nipbaru }, data: { kipappPegawaiId: tombstoned.pegawaiid, deletedAt: new Date() } });
    await expect(
      prisma.$transaction((tx) => resolvePegawai(tx, { kipappPegawaiId: tombstoned.pegawaiid, nip: tombstoned.nipbaru }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'KIPAPP_ID_SOFT_DELETED' });
  });

  it('periode: tautan per tahun hanya mengisi anchor, status lokal tidak berubah; anchor lain → konflik', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const kipappPeriodeId = 800_000 + Math.floor(Math.random() * 100_000);
    const local = await prisma.periodeKinerja.create({
      data: { name: `Lokal ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) },
    });
    const c = emptyEntityCounters();
    await prisma.$transaction((tx) => resolvePeriode(tx, { periodeid: kipappPeriodeId, tahun: year }, c));
    const linked = await prisma.periodeKinerja.findUniqueOrThrow({ where: { id: local.id } });
    expect(linked).toMatchObject({ kipappPeriodeId, isActive: local.isActive, status: local.status });
    expect(c.updated).toBe(1);

    await expect(
      prisma.$transaction((tx) => resolvePeriode(tx, { periodeid: kipappPeriodeId + 1, tahun: year }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CONFLICT' });
  });

  it('rantai IKU stub → RK Ketua: buat, segarkan nama, fallback tidak menimpa, induk beda → konflik', async () => {
    const year = 3000 + Math.floor(Math.random() * 6000);
    const periode = await prisma.periodeKinerja.create({ data: { name: `RKK ${year}`, year, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) } });
    const unit = await prisma.unitKerja.findUniqueOrThrow({ where: { slug: 'kipapp-menara-test' } });
    const tim = await prisma.tim.create({ data: { name: `Tim RKK ${graph.prefix}` } });
    const otherTim = await prisma.tim.create({ data: { name: `Tim lain ${graph.prefix}` } });
    const base = { kipappRkKetuaId: `${graph.prefix}99`, fallbackName: 'fallback', timId: tim.id, periodeId: periode.id, unitKerjaId: unit.id };

    const created = emptyEntityCounters();
    await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, name: 'Nama A' }, created));
    expect(created.inserted).toBe(2);

    const renamed = emptyEntityCounters();
    const rk = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, name: 'Nama B' }, renamed));
    expect(renamed.updated).toBe(2);
    expect(rk.name).toBe('Nama B');

    const fallbackOnly = emptyEntityCounters();
    const kept = await prisma.$transaction((tx) => ensureRkKetuaChain(tx, base, fallbackOnly));
    expect(kept.name).toBe('Nama B');
    expect(fallbackOnly.skipped).toBe(2);

    await expect(
      prisma.$transaction((tx) => ensureRkKetuaChain(tx, { ...base, timId: otherTim.id }, emptyEntityCounters())),
    ).rejects.toMatchObject({ code: 'HIERARCHY_CONFLICT' });
  });
});
