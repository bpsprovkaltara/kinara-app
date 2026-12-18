/**
 * Keanggotaan pada tim yang sudah dihapus (issue #58, review independen):
 * snapshot menyembunyikan tim terhapus, dan TIM_DIHAPUS hanya ditulis untuk
 * keanggotaan yang SUDAH ada saat tim dihapus — jadi keanggotaan baru pada
 * tim terhapus akan menghasilkan TAMBAH di /changes tanpa tanda hapus
 * apa pun, sementara snapshot menyembunyikannya (salinan konsumen menyimpang).
 * Penulisan harus ditolak di pintu repository, termasuk saat hapus tim
 * dan tambah anggota berlomba.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { recordTimTeamChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('PrismaAnggotaTimRepository.create pada tim terhapus (issue #58)', () => {
  it('menolak tim yang sudah soft-delete: tidak ada baris keanggotaan dan tidak ada entri changes', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    await new PrismaTimRepository(prisma).softDelete(tim.id);

    await expect(new PrismaAnggotaTimRepository(prisma).create({ timId: tim.id, pegawaiId: pegawai.id })).rejects.toThrow(/tim/i);

    expect(await prisma.anggotaTim.count({ where: { timId: tim.id } })).toBe(0);
    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(0);
  });

  it('balapan: hapus tim sedang berjalan (belum commit) → tambah anggota menunggu lalu ditolak; tidak ada TAMBAH sesudah TIM_DIHAPUS', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const existing = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const late = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    await new PrismaAnggotaTimRepository(prisma).create({ timId: tim.id, pegawaiId: existing.id });
    const prismaDelete = new PrismaClient();
    const prismaAdd = new PrismaClient();
    try {
      let deleteStarted: () => void = () => {};
      const started = new Promise<void>((resolve) => { deleteStarted = resolve; });
      let releaseDelete: () => void = () => {};
      const gate = new Promise<void>((resolve) => { releaseDelete = resolve; });

      const deleteTx = prismaDelete.$transaction(async (tx) => {
        await tx.tim.update({ where: { id: tim.id }, data: { deletedAt: new Date() } });
        deleteStarted();
        await gate;
        await recordTimTeamChange(tx, { changeType: 'TIM_DIHAPUS', timId: tim.id });
      }, { timeout: 15_000, maxWait: 15_000 });

      await started;
      let addSettled = false;
      const addAttempt = new PrismaAnggotaTimRepository(prismaAdd)
        .create({ timId: tim.id, pegawaiId: late.id })
        .then(() => 'created' as const, () => 'rejected' as const)
        .finally(() => { addSettled = true; });
      await sleep(400);
      expect(addSettled, 'tambah anggota harus menunggu hapus tim yang belum commit').toBe(false);

      releaseDelete();
      await deleteTx;
      expect(await addAttempt).toBe('rejected');

      expect(await prisma.anggotaTim.count({ where: { timId: tim.id, pegawaiId: late.id } })).toBe(0);
      const types = (await prisma.syncTimMembershipChange.findMany({ where: { timId: tim.id }, orderBy: { cursor: 'asc' } })).map((e) => e.changeType);
      expect(types).toEqual(['TAMBAH', 'TIM_DIHAPUS']);
    } finally {
      await prismaDelete.$disconnect();
      await prismaAdd.$disconnect();
    }
  }, 30_000);
});
