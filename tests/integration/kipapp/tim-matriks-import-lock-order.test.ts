/**
 * Regresi urutan lock impor KIPAPP `tim_matriks` vs jalur manual (review P2,
 * issue #57). Impor LAMA mencatat event di dalam loop roster SEGERA setelah
 * tiap baris ditulis (membership-lock → cursor-lock PER anggota): begitu
 * anggota pertama diproses, kursor (singleton `sync_tim_membership_change_cursor`)
 * TERKUNCI untuk sisa transaksi, padahal loop masih perlu mengunci baris
 * anggota berikutnya. Jalur manual (`PrismaAnggotaTimRepository`) selalu
 * mengunci baris membership dulu baru kursor (satu baris per transaksi). Dua
 * pola yang terbalik ini membentuk circular wait nyata: transaksi impor
 * menahan kursor sambil menunggu baris anggota berikutnya; transaksi manual
 * menahan baris anggota itu sambil menunggu kursor — dibuktikan secara
 * empiris menghasilkan `40P01 deadlock detected` dari PostgreSQL sebelum fix
 * ini ada (lihat PR #87).
 *
 * Fix: impor membuffer `{changeType, membership}` SELAMA seluruh mutasi
 * domain roster berjalan (tanpa menyentuh kursor sama sekali), dan baru
 * mencatatnya lewat `recordTimMembershipChange` SETELAH semua mutasi domain
 * tim itu selesai, masih di transaksi per-tim yang sama. Akibatnya kursor
 * hanya pernah dikunci SETELAH semua baris anggota tim ini sudah berhasil
 * dikunci/ditulis — transaksi impor tidak pernah menunggu baris BARU sambil
 * menahan kursor, sehingga urutan locknya konsisten dengan jalur manual
 * (baris → kursor) dan circular wait di atas tidak mungkin terbentuk lagi.
 *
 * Uji ini merekonstruksi interleaving dua koneksi database NYATA dengan gate
 * eksplisit (pola sama dengan `sync-tim-changes-http.test.ts`), memanggil
 * fungsi produksi (`upsertAnggotaTim`, `recordTimMembershipChange`,
 * `changeTeamMembershipRole`) PERSIS seperti dipanggil `kipapp-scope-tim-matriks.ts`
 * dan `PrismaAnggotaTimRepository`, bukan lewat `runEntries()`/`apply()` —
 * `apply()` tidak punya titik injeksi pause di antara anggota roster,
 * sehingga memaksa interleaving yang sama lewat `runEntries()` langsung akan
 * bergantung pada timing nyata (berisiko flaky). Rekonstruksi lewat primitive
 * produksi yang sama dengan gate eksplisit memberi determinisme penuh,
 * sekaligus tetap menguji fungsi nyata yang dipanggil kedua jalur itu.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { addTeamMembership, changeTeamMembershipRole } from '@/application/services/team-membership-writer';
import { recordTimMembershipChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { upsertAnggotaTim, type PendingMembershipChangeEvent } from '@/application/services/kipapp/kipapp-resolvers';
import { emptyEntityCounters } from '@/application/services/kipapp/kipapp-entry';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('urutan lock impor tim_matriks vs jalur manual (review P2, issue #57)', () => {
  it('impor dua anggota yang diselingi update manual anggota kedua tidak deadlock (dua koneksi nyata)', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai1 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawai2 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const m2 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai2.id, isKetua: false, sumber: 'KIPAPP' });

    const prismaImport = new PrismaClient();
    const prismaManual = new PrismaClient();
    try {
      // Gate 1: impor sudah menulis baris anggota pertama (lock M1 dilepas-tahan dalam tx-nya),
      // tapi (pasca fix) BELUM menyentuh kursor sama sekali — manual dipersilakan menyelip.
      let releaseImportWroteFirst: () => void = () => {};
      const importWroteFirst = new Promise<void>((resolve) => { releaseImportWroteFirst = resolve; });
      // Gate 2: manual sudah mengunci baris anggota kedua (M2) — impor baru boleh mencoba M2
      // sekarang, mensimulasikan jendela balapan nyata (manual menyelip di antara dua anggota roster).
      let releaseManualLockedM2: () => void = () => {};
      const manualLockedM2 = new Promise<void>((resolve) => { releaseManualLockedM2 = resolve; });

      const importTx = prismaImport.$transaction(async (tx) => {
        const pendingEvents: PendingMembershipChangeEvent[] = [];
        const counters = emptyEntityCounters();
        // Anggota pertama: tulis membership (lock baris anggota pertama). SENGAJA TIDAK
        // menyentuh kursor di sini (fix: event dibuffer, bukan dicatat segera).
        await upsertAnggotaTim(tx, tim.id, pegawai1.id, true, counters, pendingEvents);
        releaseImportWroteFirst();
        await manualLockedM2;
        // Anggota kedua: butuh lock M2. Manual sudah memegangnya di sini — pra-fix, baris ini
        // akan dieksekusi SAMBIL kursor sudah terkunci (dari anggota pertama) → deadlock nyata
        // dengan manual yang menahan M2 sambil menunggu kursor. Pasca-fix, kursor belum pernah
        // disentuh sama sekali sampai titik ini, jadi menunggu M2 di sini tidak menahan apa pun
        // yang manual butuhkan — manual bebas menyelesaikan transaksinya duluan.
        await upsertAnggotaTim(tx, tim.id, pegawai2.id, true, counters, pendingEvents);
        for (const event of pendingEvents) {
          await recordTimMembershipChange(tx, event);
        }
        return counters;
      }, { timeout: 15_000, maxWait: 15_000 });

      const manualTx = prismaManual.$transaction(async (tx) => {
        await importWroteFirst;
        // Jalur manual: SELALU lock baris membership dulu, baru minta kursor (sama seperti
        // `PrismaAnggotaTimRepository.update`).
        const updated = await changeTeamMembershipRole(tx, m2.id, false);
        releaseManualLockedM2();
        await recordTimMembershipChange(tx, { changeType: 'UBAH_PERAN', membership: updated });
        return updated;
      }, { timeout: 15_000, maxWait: 15_000 });

      await expect(Promise.all([importTx, manualTx])).resolves.toBeDefined();

      const row2 = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: m2.id } });
      expect(row2.isKetua).toBe(true); // impor berjalan setelah manual: state akhir milik impor

      const changesForSecond = await prisma.syncTimMembershipChange.findMany({
        where: { anggotaTimId: m2.id },
        orderBy: { cursor: 'asc' },
      });
      // Dua event (UBAH_PERAN manual, lalu UBAH_PERAN impor) tercatat tanpa deadlock.
      expect(changesForSecond.map((c) => c.changeType)).toEqual(['UBAH_PERAN', 'UBAH_PERAN']);
    } finally {
      await prismaImport.$disconnect();
      await prismaManual.$disconnect();
    }
  }, 20_000);
});
