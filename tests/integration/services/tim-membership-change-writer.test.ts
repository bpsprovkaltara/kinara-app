/**
 * Integrasi: pencatat perubahan keanggotaan tim untuk Sync API "changes"
 * (issue #56, jalur manual + ubah status). Membuktikan: satu entri per
 * mutasi, entri berisi keadaan lengkap keanggotaan, dan entri ikut rollback
 * bila mutasi dalam transaksi yang sama gagal.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { addTeamMembership, changeTeamMembershipRole, removeTeamMembership } from '@/application/services/team-membership-writer';
import {
  recordTimMembershipChange,
  readCurrentChangeCursor,
} from '@/application/services/sync-api/tim-membership-change-writer';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('tim-membership-change-writer (integrasi)', () => {
  it('menulis satu entri TAMBAH berisi keadaan lengkap keanggotaan', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const membership = await prisma.$transaction(async (tx) => {
      const created = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
      await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
      return created;
    });

    const entries = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: membership.id } });
    expect(entries).toHaveLength(1);
    expect(entries[0].changeType).toBe('TAMBAH');
    expect(entries[0].timId).toBe(tim.id);
    expect(entries[0].pegawaiId).toBe(pegawai.id);
    expect(entries[0].state).toMatchObject({
      id: membership.id,
      timId: tim.id,
      pegawaiId: pegawai.id,
      isKetua: false,
      sumber: 'MANUAL',
      status: 'SESUAI',
      deletedAt: null,
    });
  });

  it('menulis satu entri UBAH_PERAN dan satu entri KELUAR terpisah untuk mutasi berikutnya', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const membership = await prisma.$transaction(async (tx) => {
      const created = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
      await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
      return created;
    });

    await prisma.$transaction(async (tx) => {
      const updated = await changeTeamMembershipRole(tx, membership.id, true);
      await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
    });

    await prisma.$transaction(async (tx) => {
      const removed = await removeTeamMembership(tx, membership.id);
      await recordTimMembershipChange(tx, { changeType: 'KELUAR', membership: removed });
    });

    const entries = await prisma.syncTimMembershipChange.findMany({
      where: { anggotaTimId: membership.id },
      orderBy: { cursor: 'asc' },
    });
    expect(entries.map((e) => e.changeType)).toEqual(['TAMBAH', 'UBAH_PERAN', 'KELUAR']);
    expect(entries[1].state).toMatchObject({ isKetua: true });
    expect(entries[2].state).toMatchObject({ isKetua: true });
    expect((entries[2].state as { deletedAt: string | null }).deletedAt).not.toBeNull();
    // Cursor naik ketat, selaras urutan penulisan di atas.
    expect(entries[0].cursor < entries[1].cursor).toBe(true);
    expect(entries[1].cursor < entries[2].cursor).toBe(true);
  });

  it('entri perubahan ikut rollback bila mutasi dalam transaksi yang sama gagal', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const cursorSebelum = await readCurrentChangeCursor(prisma);

    await expect(
      prisma.$transaction(async (tx) => {
        const created = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'MANUAL' });
        await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
        throw new Error('simulasi gagal setelah tulis perubahan');
      }),
    ).rejects.toThrow('simulasi gagal setelah tulis perubahan');

    const membershipRow = await prisma.anggotaTim.findFirst({ where: { timId: tim.id, pegawaiId: pegawai.id } });
    expect(membershipRow).toBeNull();

    const entries = await prisma.syncTimMembershipChange.findMany({ where: { timId: tim.id, pegawaiId: pegawai.id } });
    expect(entries).toHaveLength(0);

    // Counter kursor global ikut rollback (nilai dipakai ulang oleh mutasi berikutnya).
    const cursorSesudah = await readCurrentChangeCursor(prisma);
    expect(cursorSesudah).toBe(cursorSebelum);
  });

  it('readCurrentChangeCursor mengembalikan 0 bila belum pernah ada perubahan tercatat', async () => {
    await deleteAllTestData(prisma); // tabel counter kosong lagi
    const cursor = await readCurrentChangeCursor(prisma);
    expect(cursor).toBe(BigInt(0));
  });
});
