/**
 * Perintah satu kali pengisian catatan perubahan keanggotaan tim bagi baris
 * AnggotaTim yang belum punya entri di feed changes Sync API (issue #57,
 * AC4). Terbukti lewat titik masuk yang dipakai skrip CLI
 * (`scripts/backfill-tim-membership-changes.ts`):
 * `backfillTimMembershipChanges()`.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { addTeamMembership, removeTeamMembership } from '@/application/services/team-membership-writer';
import { recordTimMembershipChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { backfillTimMembershipChanges } from '@/application/services/sync-api/tim-membership-change-backfill';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('backfillTimMembershipChanges (issue #57 AC4)', () => {
  it('mengisi entri bagi keanggotaan aktif dan yang sudah berakhir tanpa entri, dan tidak menyentuh yang sudah punya', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawaiTanpaEntri = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiBerakhirTanpaEntri = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawaiSudahPunyaEntri = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    // Baris lama tanpa entri changes (seperti sebelum issue #56/#57 ada).
    const aktifTanpaEntri = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiTanpaEntri.id, sumber: 'KIPAPP' });
    const calonBerakhir = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawaiBerakhirTanpaEntri.id, sumber: 'KIPAPP' });
    const berakhirTanpaEntri = await removeTeamMembership(prisma, calonBerakhir.id);

    // Baris yang SUDAH punya entri (jalur manual issue #56) — tidak boleh digandakan.
    const sudahPunyaEntri = await prisma.$transaction(async (tx) => {
      const created = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawaiSudahPunyaEntri.id, sumber: 'MANUAL' });
      await recordTimMembershipChange(tx, { changeType: 'TAMBAH', membership: created });
      return created;
    });

    // Database uji dipakai lintas file integration (tidak direset antar run), jadi baris lama
    // tanpa entri dari file lain mungkin ikut terbackfill — hanya baris milik uji ini yang
    // diperiksa persis di bawah; total di sini cukup "setidaknya" ketiga baris yang disiapkan.
    const result = await backfillTimMembershipChanges(prisma);
    expect(result.inserted).toBeGreaterThanOrEqual(2);
    expect(result.skipped).toBeGreaterThanOrEqual(1);

    const entriesAktif = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: aktifTanpaEntri.id } });
    expect(entriesAktif).toHaveLength(1);
    expect(entriesAktif[0].changeType).toBe('TAMBAH');
    expect(entriesAktif[0].state).toMatchObject({ deletedAt: null });

    const entriesBerakhir = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: berakhirTanpaEntri.id } });
    expect(entriesBerakhir).toHaveLength(1);
    expect(entriesBerakhir[0].changeType).toBe('KELUAR');
    expect(entriesBerakhir[0].state).toMatchObject({ deletedAt: expect.any(String) });

    const entriesSudahAda = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: sudahPunyaEntri.id } });
    expect(entriesSudahAda).toHaveLength(1); // tidak digandakan oleh backfill
  });

  it('aman dijalankan ulang: run kedua tidak menambah entri baru', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    const first = await backfillTimMembershipChanges(prisma);
    expect(first.inserted).toBeGreaterThanOrEqual(1);

    const second = await backfillTimMembershipChanges(prisma);
    expect(second.inserted).toBe(0);

    const entries = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: membership.id } });
    expect(entries).toHaveLength(1);
  });
});
