/**
 * Integration M2: scoping list, filter statusTautan, dan pengecualian aktivitas
 * belum tertaut dari search, dashboard, dan laporan bulanan (kinara_test).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaSearchRepository } from '@/infrastructure/database/repositories/PrismaSearchRepository';
import { PrismaDashboardRepository } from '@/infrastructure/database/repositories/PrismaDashboardRepository';
import { LaporanBulananBuilder } from '@/core/services/LaporanBulananBuilder';
import { cleanupTestData } from '../../utils/test-helpers';
import { createM2Base, createM2Pegawai, createM2RkGraph, createM2Tim, type M2Pegawai } from './m2-fixture';

const prisma = new PrismaClient();
const repo = new PrismaAktivitasRepository(prisma);
let owner: M2Pegawai;
let ketua: M2Pegawai;
let ketuaLain: M2Pegawai;
let ketuaTimDihapus: M2Pegawai;
let pegawaiLain: M2Pegawai;
let admin: M2Pegawai;
let timId: string;
let unlinkedId: string;
let linkedId: string;
let archivedId: string;
const DUE = new Date('2026-06-15');
const NAMA_TERTAUT = 'Aktivitas Test M2 cari';
const NAMA_BELUM_TERTAUT = 'Catatan Test M2 cari';

const scopeOf = (p: M2Pegawai) => ({ pegawaiId: p.id, role: p.role, unitKerjaId: p.unitKerja.id });
const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id);

beforeAll(async () => {
  await cleanupTestData(prisma);
  const { unitKerja, periode } = await createM2Base(prisma);
  owner = await createM2Pegawai(prisma, unitKerja);
  ketua = await createM2Pegawai(prisma, unitKerja);
  ketuaLain = await createM2Pegawai(prisma, unitKerja);
  ketuaTimDihapus = await createM2Pegawai(prisma, unitKerja);
  pegawaiLain = await createM2Pegawai(prisma, unitKerja);
  admin = await createM2Pegawai(prisma, unitKerja, 'KEPALA');

  timId = (
    await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: owner.id }, { pegawaiId: ketua.id, isKetua: true }])
  ).id;
  await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: ketuaLain.id, isKetua: true }]);
  const timDihapus = await createM2Tim(prisma, unitKerja.id, periode.id, [
    { pegawaiId: owner.id },
    { pegawaiId: ketuaTimDihapus.id, isKetua: true },
  ]);
  await prisma.tim.update({ where: { id: timDihapus.id }, data: { deletedAt: new Date() } });

  const graph = await createM2RkGraph(prisma, { timId, unitKerjaId: unitKerja.id, periodeId: periode.id, anggotaPegawaiId: owner.id });
  const archivedRk = await prisma.rKAnggota.create({
    data: { proyekId: graph.proyekId, code: 'RKA-TEST-M2-LIST-ARSIP', name: 'RK Test M2 list arsip', status: 'DRAFT', anggota: { create: { pegawaiId: owner.id } } },
  });

  unlinkedId = (await prisma.aktivitas.create({ data: { pegawaiId: owner.id, code: 'CTT-0001', name: NAMA_BELUM_TERTAUT, dueDate: DUE } })).id;
  archivedId = (await prisma.aktivitas.create({ data: { rkAnggotaId: archivedRk.id, code: 'AKT-01', name: 'Aktivitas Test M2 arsip', dueDate: DUE } })).id;
  await prisma.rKAnggota.update({ where: { id: archivedRk.id }, data: { deletedAt: new Date() } });
  linkedId = (await prisma.aktivitas.create({ data: { rkAnggotaId: graph.rkAnggotaId, code: 'AKT-01', name: NAMA_TERTAUT, dueDate: DUE } })).id;
});

afterAll(async () => {
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

describe('List aktivitas — scoping dan statusTautan', () => {
  it.each([
    ['pemilik', () => owner, true],
    ['ketua tim pemilik', () => ketua, true],
    ['admin', () => admin, true],
    ['ketua tim lain', () => ketuaLain, false],
    ['ketua tim yang di-soft-delete', () => ketuaTimDihapus, false],
    ['pegawai lain', () => pegawaiLain, false],
  ])('BELUM_TERTAUT terlihat oleh %s = %s', async (_label, actor, visible) => {
    const rows = await repo.findAll({ scope: scopeOf(actor()), statusTautan: ['BELUM_TERTAUT'], limit: 100 });
    expect(ids(rows).includes(unlinkedId)).toBe(visible);
  });

  it('default list tidak memuat baris belum tertaut tetapi memuat tertaut dan RK diarsipkan', async () => {
    const rows = await repo.findAll({ scope: scopeOf(owner), limit: 100 });
    expect(ids(rows)).toEqual(expect.arrayContaining([linkedId, archivedId]));
    expect(ids(rows)).not.toContain(unlinkedId);
    expect(await repo.count({ scope: scopeOf(owner) })).toBe(rows.length);
  });

  it('filter per keadaan', async () => {
    expect(ids(await repo.findAll({ scope: scopeOf(owner), statusTautan: ['TERTAUT'], limit: 100 }))).toEqual([linkedId]);
    expect(ids(await repo.findAll({ scope: scopeOf(owner), statusTautan: ['PERLU_TAUTAN_ULANG'], limit: 100 }))).toEqual([archivedId]);
  });

  it('filter pegawaiId mencakup pemilik aktivitas belum tertaut', async () => {
    const rows = await repo.findAll({ scope: scopeOf(owner), pegawaiId: owner.id, statusTautan: ['BELUM_TERTAUT'], limit: 100 });
    expect(ids(rows)).toEqual([unlinkedId]);
  });

  it('filter berbasis Tim/RK hanya mengembalikan aktivitas tertaut', async () => {
    const rows = await repo.findAll({
      scope: scopeOf(admin),
      timId,
      statusTautan: ['TERTAUT', 'BELUM_TERTAUT', 'PERLU_TAUTAN_ULANG'],
      limit: 100,
    });
    expect(ids(rows)).not.toContain(unlinkedId);
  });

  it('detail scoped: ketua pemilik dapat membuka, pegawai lain tidak', async () => {
    expect(await repo.findByIdInScope(unlinkedId, scopeOf(ketua))).not.toBeNull();
    expect(await repo.findByIdInScope(unlinkedId, scopeOf(pegawaiLain))).toBeNull();
  });
});

describe('Alur existing mengabaikan aktivitas belum tertaut', () => {
  it('search global', async () => {
    const search = new PrismaSearchRepository(prisma);
    for (const actor of [owner, admin]) {
      const result = await search.globalSearch({ q: 'Test M2 cari', limit: 20, scope: scopeOf(actor) });
      const aktivitasIds = result.aktivitas.map((a) => a.id);
      expect(aktivitasIds).toContain(linkedId);
      expect(aktivitasIds).not.toContain(unlinkedId);
    }
  });

  it('aktivitas terbaru dashboard (KEPALA)', async () => {
    const dashboard = new PrismaDashboardRepository(prisma);
    const rows = await dashboard.findRecentActivities({ role: 'KEPALA', pegawaiId: admin.id, unitKerjaId: admin.unitKerja.id });
    // Row dashboard tidak membawa id; bedakan lewat nama.
    const names = rows.map((r) => r.name);
    expect(names).toContain(NAMA_TERTAUT);
    expect(names).not.toContain(NAMA_BELUM_TERTAUT);
  });

  it('snapshot laporan bulanan pegawai dan tim hanya menghitung aktivitas tertaut aktif', async () => {
    const builder = new LaporanBulananBuilder(prisma);
    const pegawaiSnap = await builder.buildPegawaiSnapshot(owner.id, 2026, 6);
    expect(pegawaiSnap.totalAktivitas).toBe(1);
    const timSnap = await builder.buildTimSnapshot(timId, 2026, 6);
    expect(timSnap.totalAktivitas).toBe(1);
  });
});
