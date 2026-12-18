/**
 * Regresi urutan lock TIM_DIUBAH (impor `upsertTim`) vs jalur manual (review
 * independen, issue #58 — sama persis dengan regresi lock-order issue #57 di
 * `tim-matriks-import-lock-order.test.ts`, tapi untuk entri TIM_DIUBAH alih-alih
 * TAMBAH/UBAH_PERAN per-anggota).
 *
 * Sebelum fix: `upsertTim` memanggil `recordTimTeamChange` SEGERA setelah
 * `tx.tim.update()`, SEBELUM `kipapp-scope-tim-matriks.ts` memproses roster
 * (`upsertAnggotaTim` per anggota). `recordTimTeamChange` mengunci kursor
 * singleton untuk SETIAP keanggotaan aktif tim itu (loop membaca semua
 * anggota lalu menulis satu baris changes per anggota). Akibatnya transaksi
 * impor menahan lock kursor SEBELUM roster loop sempat mengunci baris anggota
 * yang akan diubahnya sendiri (mis. `upsertAnggotaTim` menulis ulang
 * `isKetua`) — persis pola yang didokumentasikan sebagai berbahaya di
 * komentar `upsertAnggotaTim`: "jalur manual selalu mengunci baris membership
 * dulu baru kursor". Bila transaksi manual konkuren memegang baris anggota
 * itu dan menunggu kursor, sementara transaksi impor memegang kursor dan
 * menunggu baris anggota itu, PostgreSQL mendeteksi deadlock (40P01) —
 * dibuktikan nyata sebelum fix ini ada.
 *
 * Fix: `upsertTim` membuffer `{changeType, timId}` (`PendingTeamChangeEvent`)
 * alih-alih mencatatnya segera; `kipapp-scope-tim-matriks.ts` mencatatnya
 * lewat `recordTimTeamChange` SETELAH roster loop (dan `endMissingKipappMemberships`)
 * selesai, sama seperti `pendingEvents` keanggotaan.
 *
 * Uji ini merekonstruksi interleaving itu dengan dua koneksi nyata dan gate
 * eksplisit (pola sama dengan `tim-matriks-import-lock-order.test.ts`),
 * memanggil fungsi produksi langsung (`upsertTim`, `upsertAnggotaTim`,
 * `recordTimMembershipChange`, `recordTimTeamChange`, `changeTeamMembershipRole`)
 * alih-alih lewat `apply()`, supaya titik injeksi gate presisi dan deterministik.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createTestPegawai, createTestPeriode, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { addTeamMembership, changeTeamMembershipRole } from '@/application/services/team-membership-writer';
import { recordTimMembershipChange, recordTimTeamChange } from '@/application/services/sync-api/tim-membership-change-writer';
import {
  upsertTim,
  upsertAnggotaTim,
  type PendingMembershipChangeEvent,
  type PendingTeamChangeEvent,
} from '@/application/services/kipapp/kipapp-resolvers';
import { emptyEntityCounters } from '@/application/services/kipapp/kipapp-entry';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('urutan lock TIM_DIUBAH (upsertTim) vs jalur manual (issue #58, regresi issue #57)', () => {
  it('ubah nama tim via impor, diselingi update manual anggota kedua, tidak deadlock', async () => {
    const unit = await createTestUnitKerja(prisma);
    const periode = await createTestPeriode(prisma);
    const kipappTimId = `kipapp-tim-${randomUUID()}`;
    const tim = await createTestTim(prisma, {
      name: 'Nama Lama',
      kipappTimId,
      unitKerjaId: unit.id,
      periodeId: periode.id,
    });
    const pegawai1 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawai2 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const m1 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai1.id, isKetua: false, sumber: 'KIPAPP' });
    const m2 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai2.id, isKetua: false, sumber: 'KIPAPP' });

    const prismaImport = new PrismaClient();
    const prismaManual = new PrismaClient();
    try {
      // Gate 1: upsertTim (ubah nama, membuffer TIM_DIUBAH) sudah selesai —
      // manual dipersilakan menyelip sebelum roster loop impor berjalan.
      let releaseTeamChangeHandled: () => void = () => {};
      const teamChangeHandled = new Promise<void>((resolve) => { releaseTeamChangeHandled = resolve; });
      // Gate 2: manual sudah mengunci baris M2 — impor baru boleh mencoba M2.
      let releaseManualLockedM2: () => void = () => {};
      const manualLockedM2 = new Promise<void>((resolve) => { releaseManualLockedM2 = resolve; });

      const importTx = prismaImport.$transaction(async (tx) => {
        const counters = emptyEntityCounters();
        // upsertTim dengan nama baru -> teamFieldsChanged true -> MEMBUFFER
        // (bukan mencatat segera) event TIM_DIUBAH ke pendingTeamChanges.
        const pendingTeamChanges: PendingTeamChangeEvent[] = [];
        await upsertTim(
          tx,
          { kipappTimId, name: 'Nama Baru', fallbackName: 'Nama Baru', unitKerjaId: unit.id, periodeId: periode.id },
          counters,
          pendingTeamChanges,
        );
        releaseTeamChangeHandled();
        await manualLockedM2;
        // Roster loop (seperti kipapp-scope-tim-matriks.ts): anggota kedua
        // butuh lock baris M2 untuk menulis ulang isKetua -> manual memegangnya.
        const pendingEvents: PendingMembershipChangeEvent[] = [];
        await upsertAnggotaTim(tx, tim.id, pegawai2.id, true, counters, pendingEvents);
        // Kursor baru disentuh SETELAH roster loop selesai (urutan produksi
        // `kipapp-scope-tim-matriks.ts`): pendingEvents dulu, baru pendingTeamChanges.
        for (const event of pendingEvents) {
          await recordTimMembershipChange(tx, event);
        }
        for (const event of pendingTeamChanges) {
          await recordTimTeamChange(tx, event);
        }
        return counters;
      }, { timeout: 15_000, maxWait: 15_000 });

      const manualTx = prismaManual.$transaction(async (tx) => {
        await teamChangeHandled;
        const updated = await changeTeamMembershipRole(tx, m2.id, false);
        releaseManualLockedM2();
        await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
        return updated;
      }, { timeout: 15_000, maxWait: 15_000 });

      await expect(Promise.all([importTx, manualTx])).resolves.toBeDefined();

      // Fix tidak hanya menghindari deadlock — TIM_DIUBAH tetap harus benar-benar
      // tercatat untuk KEDUA keanggotaan (buffering bukan berarti dilewatkan).
      const timDiubah = await prisma.syncTimMembershipChange.findMany({
        where: { timId: tim.id, changeType: 'TIM_DIUBAH' },
      });
      expect(timDiubah.map((e) => e.anggotaTimId).sort()).toEqual([m1.id, m2.id].sort());
    } finally {
      await prismaImport.$disconnect();
      await prismaManual.$disconnect();
    }
  }, 20_000);
});
