/**
 * Integrasi PrismaPeriodeKinerjaRepository terhadap kinara_test: soft delete,
 * filter, dan aktivasi eksklusif (hanya satu periode aktif).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaPeriodeKinerjaRepository } from '@/infrastructure/database/repositories/PrismaPeriodeKinerjaRepository';
import { JenisPeriode, PeriodeStatus } from '@/core/entities/PeriodeKinerja';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
const repo = new PrismaPeriodeKinerjaRepository(prisma);

const create = (year: number) =>
  repo.create({ name: `Periode Test ${year}`, year, jenis: JenisPeriode.TAHUNAN, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`) });

beforeAll(async () => {
  await deleteAllTestData(prisma);
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('PrismaPeriodeKinerjaRepository', () => {
  it('create menyimpan sebagai DRAFT nonaktif dan dapat dicari lewat id/tahun', async () => {
    const p = await create(2071);
    expect(p).toMatchObject({ year: 2071, status: 'DRAFT', isActive: false });
    expect((await repo.findById(p.id))?.name).toBe('Periode Test 2071');
    expect((await repo.findByYear(2071))?.id).toBe(p.id);
    expect(await repo.findByYear(2070)).toBeNull();
  });

  it('activate menonaktifkan periode aktif lain dalam satu transaksi', async () => {
    const a = await create(2072);
    const b = await create(2073);
    await repo.activate(a.id);
    expect((await repo.findActive())?.id).toBe(a.id);

    const activated = await repo.activate(b.id);
    expect(activated).toMatchObject({ isActive: true, status: 'AKTIF' });
    expect((await repo.findActive())?.id).toBe(b.id);
    expect((await repo.findById(a.id))?.isActive).toBe(false);

    expect((await repo.deactivate(b.id)).isActive).toBe(false);
    expect(await repo.findActive()).toBeNull();
  });

  it('update, changeStatus, filter, count, dan yearExists', async () => {
    const p = await create(2074);
    const updated = await repo.update(p.id, { name: 'Periode Test 2074 Revisi', isActive: false });
    expect(updated.name).toBe('Periode Test 2074 Revisi');
    expect((await repo.changeStatus(p.id, PeriodeStatus.PENILAIAN)).status).toBe('PENILAIAN');

    const byStatus = await repo.findAll({ status: PeriodeStatus.PENILAIAN });
    expect(byStatus.map((x) => x.id)).toEqual([p.id]);
    expect(await repo.count({ status: PeriodeStatus.PENILAIAN })).toBe(1);
    expect(await repo.count({ year: 2074 })).toBe(1);
    expect((await repo.findAll({ year: 2074, isActive: false, page: 1, limit: 5 })).map((x) => x.id)).toEqual([p.id]);

    expect(await repo.yearExists(2074)).toBe(true);
    expect(await repo.yearExists(2074, p.id)).toBe(false);
  });

  it('softDelete menyembunyikan periode dari semua pencarian', async () => {
    const p = await create(2075);
    await repo.softDelete(p.id);
    expect(await repo.findById(p.id)).toBeNull();
    expect(await repo.findByYear(2075)).toBeNull();
    expect(await repo.yearExists(2075)).toBe(false);
    expect((await repo.findAll({ year: 2075 })).length).toBe(0);
  });
});
