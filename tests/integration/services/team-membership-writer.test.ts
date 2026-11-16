/**
 * Integrasi: pintu tulis tunggal keanggotaan tim terhadap PostgreSQL uji.
 * Membuktikan door bisa ikut transaksi pemanggil (rollback ikut batal) dan
 * mencakup ketiga pola pemanggil asli: tambah anggota, ubah peran, keluarkan.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  addTeamMembership,
  changeTeamMembershipRole,
  removeTeamMembership,
} from '@/application/services/team-membership-writer';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('team-membership-writer (integrasi)', () => {
  it('addTeamMembership menulis baris anggotaTim aktif', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const created = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, isKetua: true });

    const row = await prisma.anggotaTim.findUnique({ where: { id: created.id } });
    expect(row).toMatchObject({ timId: tim.id, pegawaiId: pegawai.id, isKetua: true, deletedAt: null });
  });

  it('changeTeamMembershipRole dan removeTeamMembership menulis update/soft-delete', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    await changeTeamMembershipRole(prisma, membership.id, true);
    const promoted = await prisma.anggotaTim.findUnique({ where: { id: membership.id } });
    expect(promoted?.isKetua).toBe(true);

    await removeTeamMembership(prisma, membership.id);
    const removed = await prisma.anggotaTim.findUnique({ where: { id: membership.id } });
    expect(removed?.deletedAt).not.toBeNull();
  });

  it('bisa dipanggil di dalam transaksi pemanggil dan ikut rollback bila langkah lain gagal', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    await expect(
      prisma.$transaction(async (tx) => {
        await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id, isKetua: true });
        // Simulasi langkah lain pada transaksi yang sama gagal setelah door menulis.
        throw new Error('simulasi gagal setelah tulis keanggotaan');
      }),
    ).rejects.toThrow('simulasi gagal setelah tulis keanggotaan');

    const row = await prisma.anggotaTim.findFirst({ where: { timId: tim.id, pegawaiId: pegawai.id } });
    expect(row).toBeNull();
  });

  it('transaksi yang berhasil menyimpan tulisan door secara permanen', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const membershipId = await prisma.$transaction(async (tx) => {
      const membership = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id });
      await changeTeamMembershipRole(tx, membership.id, true);
      return membership.id;
    });

    const row = await prisma.anggotaTim.findUnique({ where: { id: membershipId } });
    expect(row).toMatchObject({ timId: tim.id, pegawaiId: pegawai.id, isKetua: true, deletedAt: null });
  });
});
