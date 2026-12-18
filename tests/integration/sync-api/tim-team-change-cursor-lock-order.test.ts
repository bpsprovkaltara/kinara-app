/**
 * Urutan kursor vs pembacaan keanggotaan pada `recordTimTeamChange` (review
 * independen issue #58: "state keanggotaan basi pada kursor yang lebih
 * besar"). Entri TIM_DIUBAH/TIM_DIHAPUS membawa keadaan keanggotaan yang
 * DIBACA dalam fungsi itu; bila bacaan terjadi SEBELUM kursor dikunci,
 * transaksi lain yang sudah memegang kursor (dan mutasi anggota yang belum
 * commit) dapat commit lebih dulu — entri tim lalu memuat keadaan lama
 * dengan kursor LEBIH BESAR, sehingga konsumen yang menimpa salinannya
 * "mundur". Uji ini memakai dua koneksi nyata dan gerbang eksplisit.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';
import { addTeamMembership, changeTeamMembershipRole } from '@/application/services/team-membership-writer';
import { recordTimMembershipChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { createTestPegawai, createTestPeriode, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function setup() {
  const unit = await createTestUnitKerja(prisma);
  const periode = await createTestPeriode(prisma);
  const tim = await createTestTim(prisma, { name: 'Tim Awal Kursor', unitKerjaId: unit.id, periodeId: periode.id });
  const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
  const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, isKetua: false });
  return { tim, membership };
}

async function entriesFor(anggotaTimId: string) {
  return prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId }, orderBy: { cursor: 'asc' } });
}

describe('recordTimTeamChange: kursor dikunci sebelum membaca keanggotaan (issue #58)', () => {
  it('mutasi anggota yang memegang kursor lebih dulu: entri TIM_DIUBAH menunggu dan memuat keadaan TERBARU', async () => {
    const { tim, membership } = await setup();
    const prismaManual = new PrismaClient();
    const prismaRename = new PrismaClient();
    try {
      let manualHoldsCursor: () => void = () => {};
      const manualReady = new Promise<void>((resolve) => { manualHoldsCursor = resolve; });
      let releaseManual: () => void = () => {};
      const manualGate = new Promise<void>((resolve) => { releaseManual = resolve; });

      // Jalur manual: ubah peran + catat (kursor TERKUNCI), lalu tahan sebelum commit.
      const manualTx = prismaManual.$transaction(async (tx) => {
        const updated = await changeTeamMembershipRole(tx, membership.id, true);
        await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
        manualHoldsCursor();
        await manualGate;
      }, { timeout: 15_000, maxWait: 15_000 });

      await manualReady;
      // Ubah nama tim: harus BLOK di kursor sampai manual commit (bukan membaca isKetua lama).
      let renameDone = false;
      const renameTx = new PrismaTimRepository(prismaRename)
        .update(tim.id, { name: 'Tim Setelah Rename' })
        .then(() => { renameDone = true; });
      await sleep(400);
      expect(renameDone, 'rename harus menunggu kursor yang dipegang transaksi manual').toBe(false);

      releaseManual();
      await Promise.all([manualTx, renameTx]);

      const entries = await entriesFor(membership.id);
      expect(entries.map((e) => e.changeType)).toEqual(['UBAH_PERAN', 'TIM_DIUBAH']);
      // Entri dengan kursor TERBESAR harus berisi keadaan terbaru (isKetua true), bukan yang lama.
      expect(entries.at(-1)!.state).toMatchObject({ isKetua: true, tim: { name: 'Tim Setelah Rename' } });
    } finally {
      await prismaManual.$disconnect();
      await prismaRename.$disconnect();
    }
  }, 30_000);

  it('mutasi anggota belum mencatat (baru memegang baris): rename commit lebih dulu, entri manual berkursor lebih besar membawa keadaan terbaru', async () => {
    const { tim, membership } = await setup();
    const prismaManual = new PrismaClient();
    const prismaRename = new PrismaClient();
    try {
      let rowLocked: () => void = () => {};
      const rowLockedSignal = new Promise<void>((resolve) => { rowLocked = resolve; });
      let releaseManual: () => void = () => {};
      const manualGate = new Promise<void>((resolve) => { releaseManual = resolve; });

      const manualTx = prismaManual.$transaction(async (tx) => {
        const updated = await changeTeamMembershipRole(tx, membership.id, true);
        rowLocked();
        await manualGate; // kursor BELUM diambil
        await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
      }, { timeout: 15_000, maxWait: 15_000 });

      await rowLockedSignal;
      // Rename tidak butuh baris anggota -> commit duluan dengan keadaan anggota LAMA (isKetua false).
      await new PrismaTimRepository(prismaRename).update(tim.id, { name: 'Tim Rename Duluan' });
      releaseManual();
      await manualTx;

      const entries = await entriesFor(membership.id);
      expect(entries.map((e) => e.changeType)).toEqual(['TIM_DIUBAH', 'UBAH_PERAN']);
      expect(entries[0]!.state).toMatchObject({ isKetua: false });
      // Urutan commit == urutan kursor: konsumen berakhir pada keadaan terbaru.
      expect(entries[1]!.state).toMatchObject({ isKetua: true });
      expect(entries[1]!.cursor > entries[0]!.cursor).toBe(true);
    } finally {
      await prismaManual.$disconnect();
      await prismaRename.$disconnect();
    }
  }, 30_000);
});
