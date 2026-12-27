/**
 * Integration M2: PrismaAktivitasRepository untuk aktivitas belum tertaut.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { cleanupTestData } from '../../utils/test-helpers';
import { createM2Base, createM2Pegawai, createM2RkGraph, createM2Tim, type M2Pegawai } from './m2-fixture';

const prisma = new PrismaClient();
const repo = new PrismaAktivitasRepository(prisma);
let owner: M2Pegawai;
let other: M2Pegawai;
let rkAnggotaId: string;

beforeAll(async () => {
  await cleanupTestData(prisma);
  const base = await createM2Base(prisma);
  owner = await createM2Pegawai(prisma, base.unitKerja);
  other = await createM2Pegawai(prisma, base.unitKerja);
  const tim = await createM2Tim(prisma, base.unitKerja.id, base.periode.id, [{ pegawaiId: owner.id, isKetua: true }]);
  rkAnggotaId = (
    await createM2RkGraph(prisma, {
      timId: tim.id,
      unitKerjaId: base.unitKerja.id,
      periodeId: base.periode.id,
      anggotaPegawaiId: owner.id,
    })
  ).rkAnggotaId;
});

afterAll(async () => {
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

describe('PrismaAktivitasRepository — keadaan tautan', () => {
  it('memetakan aktivitas belum tertaut (pegawaiId, statusTautan)', async () => {
    const row = await prisma.aktivitas.create({
      data: { pegawaiId: owner.id, code: 'CTT-0700', name: 'Catatan Test M2 map' },
    });
    const found = await repo.findById(row.id);
    expect(found?.rkAnggotaId).toBeNull();
    expect(found?.pegawaiId).toBe(owner.id);
    expect(found?.statusTautan).toBe('BELUM_TERTAUT');
  });

  it('aktivitas pada RK yang di-soft-delete menjadi PERLU_TAUTAN_ULANG dan tetap terbaca', async () => {
    const existingRk = await prisma.rKAnggota.findUniqueOrThrow({ where: { id: rkAnggotaId }, select: { proyekId: true } });
    const rk2 = await prisma.rKAnggota.create({
      data: { proyekId: existingRk.proyekId, code: 'RKA-TEST-M2-ARSIP', name: 'RK Test M2 arsip', status: 'DRAFT', anggota: { create: { pegawaiId: owner.id } } },
    });
    const row = await prisma.aktivitas.create({ data: { rkAnggotaId: rk2.id, code: 'AKT-71', name: 'Aktivitas Test M2 arsip' } });
    expect((await repo.findById(row.id))?.statusTautan).toBe('TERTAUT');

    await prisma.rKAnggota.update({ where: { id: rk2.id }, data: { deletedAt: new Date() } });
    const found = await repo.findById(row.id);
    expect(found?.statusTautan).toBe('PERLU_TAUTAN_ULANG');
    expect(found?.rkAnggota?.id).toBe(rk2.id);
  });

  it('unlinkedCodeExists per pemilik, mengabaikan baris soft-deleted dan excludeId', async () => {
    const row = await prisma.aktivitas.create({
      data: { pegawaiId: owner.id, code: 'CTT-0800', name: 'Catatan Test M2 kode' },
    });
    expect(await repo.unlinkedCodeExists(owner.id, 'CTT-0800')).toBe(true);
    expect(await repo.unlinkedCodeExists(owner.id, 'CTT-0800', row.id)).toBe(false);
    expect(await repo.unlinkedCodeExists(other.id, 'CTT-0800')).toBe(false);
    await prisma.aktivitas.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
    expect(await repo.unlinkedCodeExists(owner.id, 'CTT-0800')).toBe(false);
  });
});

describe('PrismaAktivitasRepository — create belum tertaut', () => {
  it('menghasilkan CTT-0001, CTT-0002 per pemilik dan memakai max baris aktif', async () => {
    const fresh = await createM2Pegawai(prisma, owner.unitKerja);
    const a = await repo.create({ pegawaiId: fresh.id, name: 'Catatan Test M2 seq 1' });
    const b = await repo.create({ pegawaiId: fresh.id, name: 'Catatan Test M2 seq 2' });
    expect(a.code).toBe('CTT-0001');
    expect(b.code).toBe('CTT-0002');
    expect(a.rkAnggotaId).toBeNull();
    expect(a.statusTautan).toBe('BELUM_TERTAUT');

    const otherOwner = await createM2Pegawai(prisma, owner.unitKerja);
    expect((await repo.create({ pegawaiId: otherOwner.id, name: 'Catatan Test M2 seq lain' })).code).toBe('CTT-0001');

    await repo.softDelete(b.id);
    expect((await repo.create({ pegawaiId: fresh.id, name: 'Catatan Test M2 seq 3' })).code).toBe('CTT-0002');
  });

  it('create tertaut tetap memakai kode AKT- per RK', async () => {
    const created = await repo.create({ rkAnggotaId, name: 'Aktivitas Test M2 tertaut seq' });
    expect(created.code).toMatch(/^AKT-\d{2,}$/);
    expect(created.statusTautan).toBe('TERTAUT');
  });
});

describe('PrismaAktivitasRepository — countByStatus', () => {
  it('menghitung seluruh hasil filter per status, mengabaikan filter status dan halaman', async () => {
    const pegawai = await createM2Pegawai(prisma, owner.unitKerja);
    const data = (['TODO', 'TODO', 'TODO', 'DONE', 'BLOCKED'] as const).map((status, i) => ({
      pegawaiId: pegawai.id,
      code: `CTT-09${i}0`,
      name: `Catatan Test M2 hitung ${i}`,
      status,
    }));
    await prisma.aktivitas.createMany({ data });
    await prisma.aktivitas.create({
      data: { ...data[0], code: 'CTT-0990', name: 'Catatan Test M2 hitung terhapus', deletedAt: new Date() },
    });

    const filters = { pegawaiId: pegawai.id, statusTautan: ['BELUM_TERTAUT' as const], page: 1, limit: 2 };
    expect(await repo.countByStatus(filters)).toEqual({ TODO: 3, DONE: 1, BLOCKED: 1 });
    expect(await repo.countByStatus({ ...filters, status: 'DONE' })).toEqual({ TODO: 3, DONE: 1, BLOCKED: 1 });
    expect(await repo.countByStatus({ ...filters, search: 'hitung 3' })).toEqual({ DONE: 1 });
  });
});
