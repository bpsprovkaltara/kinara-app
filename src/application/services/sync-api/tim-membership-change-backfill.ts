/**
 * Modul: pengisian satu kali catatan perubahan keanggotaan tim (issue #57 AC4).
 * Baris `AnggotaTim` yang sudah ada sebelum feed changes Sync API mencatatnya
 * (dibuat lewat impor KIPAPP sebelum issue #57, atau lewat seed/skrip lain
 * yang menulis langsung ke `team-membership-writer.ts` tanpa lewat recorder)
 * tidak punya entri di `sync_tim_membership_change`. Fungsi ini mengisi satu
 * entri bagi setiap baris yang belum punya, memakai keadaan TERKINI baris itu
 * (bukan replay riwayat): aktif → TAMBAH, sudah berakhir → KELUAR — sehingga
 * konsumen baru yang mulai dari changes (tanpa snapshot) melihat baris itu
 * sama seperti konsumen yang sudah ada (lihat ADR issue #49, user story #50).
 *
 * Issue #58: tim yang SUDAH dihapus sebelum feed mencatat penghapusan tim
 * juga diisi — setelah TAMBAH/KELUAR di atas, SEMUA keanggotaan pada tim
 * terhapus (aktif maupun yang sudah berakhir, keputusan pengguna) yang belum
 * bertanda mendapat satu entri TIM_DIHAPUS (lihat `backfillDeletedTim`),
 * dengan keadaan keanggotaannya apa adanya; supaya konsumen yang menyimpan
 * salinan keanggotaan itu tidak menyimpang selamanya (snapshot sudah
 * menyembunyikan tim terhapus). Idempoten per keanggotaan: penanda TIM_DIHAPUS
 * yang sudah ada (jalur normal, atau pengisian sebelumnya) tidak digandakan.
 *
 * Aman dijalankan ulang (idempoten): tiap baris ditulis dalam transaksinya
 * sendiri dengan pengecekan ulang DI DALAM transaksi itu — baris yang sudah
 * punya entri (baik dari jalur normal maupun dari pemanggilan fungsi ini
 * sebelumnya) tidak pernah digandakan, termasuk bila proses terhenti di
 * tengah jalan dan dijalankan ulang.
 *
 * Aman dari balapan (review P1, issue #57): `findMany` di atas HANYA
 * dipakai menentukan KANDIDAT id yang mungkin perlu diisi, bukan sumber
 * kebenaran state atau keputusan tulis. Di dalam transaksi per-baris, urutan
 * WAJIB: (1) `SELECT ... FOR UPDATE` pada baris AnggotaTim itu — row lock
 * INI DULU, sebelum apa pun lain, supaya (a) backfill konkuren lain pada
 * baris yang SAMA harus menunggu sampai transaksi ini commit/rollback
 * (mencegah duplikat — `anggotaTimId` BUKAN unique di
 * `sync_tim_membership_change`, jadi pengecekan "sudah ada" saja TIDAK cukup
 * tanpa serialisasi lewat lock baris ini), dan (b) baris yang dibaca di sini
 * adalah keadaan TERKINI (bukan hasil scan basi di luar transaksi) — mutasi
 * normal (mis. KELUAR) yang commit SETELAH scan awal tapi SEBELUM transaksi
 * baris ini berjalan tidak lagi membuat backfill menulis TAMBAH basi; (2)
 * baru setelah row lock didapat, cek entri existing; (3) baru
 * `recordTimMembershipChange` (lock kursor) bila belum ada — urutan ini
 * sama dengan jalur normal (manual/impor): membership-row lock →
 * existing-event check → cursor lock. Sebelum semuanya, baris TIM dikunci
 * (`lockTimRow`, mode share): hapus/ubah tim yang konkuren memegang kursor lalu
 * menulis entri TIM_* untuk anggota yang sama (FK entri → anggota_tim, FOR KEY
 * SHARE) akan deadlock dengan FOR UPDATE di atas bila backfill sudah memegang
 * baris anggota; dengan kunci tim lebih dulu, salah satunya menunggu di tim dan
 * pengecekan entri berikutnya melihat entri TIM_* yang sudah commit.
 */
import type { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';
import {
  recordTimMembershipChange,
  recordTimTeamChange,
  type TimMembershipChangeType,
} from '@/application/services/sync-api/tim-membership-change-writer';
import { lockTimRow } from '@/application/services/sync-api/tim-row-lock';
import type { TeamMembershipRecord } from '@/application/services/team-membership-writer';

export interface BackfillTimMembershipChangesResult {
  /** Jumlah baris AnggotaTim yang diperiksa (punya entri atau tidak). */
  scanned: number;
  /** Jumlah entri baru yang ditulis pada pemanggilan ini. */
  inserted: number;
  /** Jumlah baris yang dilewati karena sudah punya entri. */
  skipped: number;
  /**
   * Jumlah entri TIM_DIHAPUS yang ditulis (atau, pada dry run, akan ditulis)
   * untuk keanggotaan (aktif maupun berakhir) pada tim yang SUDAH dihapus
   * tanpa penanda TIM_DIHAPUS (issue #58).
   */
  timDihapus: number;
}

/** Keadaan aktif → TAMBAH (baru muncul di feed); sudah berakhir → KELUAR (keadaan akhir). */
function backfillChangeType(row: { deletedAt: Date | null }): TimMembershipChangeType {
  return row.deletedAt ? 'KELUAR' : 'TAMBAH';
}

/**
 * Kunci satu baris AnggotaTim (`SELECT ... FOR UPDATE`) dan kembalikan keadaan
 * TERKINI-nya (hasil SELECT ini, bukan hasil scan di luar transaksi). Query
 * mentah dipakai karena Prisma Client belum mendukung `FOR UPDATE` deklaratif;
 * `id` diparameterisasi aman lewat tagged template `$queryRaw` (bukan interpolasi
 * string). Kolom dipetakan manual dari nama kolom snake_case (lihat schema.prisma)
 * ke bentuk `TeamMembershipRecord` yang dipakai `recordTimMembershipChange`.
 */
async function lockCurrentMembership(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<TeamMembershipRecord | null> {
  const rows = await tx.$queryRaw<TeamMembershipRecord[]>`
    SELECT
      "id", "tim_id" AS "timId", "pegawai_id" AS "pegawaiId", "is_ketua" AS "isKetua",
      "created_at" AS "createdAt", "updated_at" AS "updatedAt", "deleted_at" AS "deletedAt",
      "tanggal_mulai" AS "tanggalMulai", "tanggal_selesai" AS "tanggalSelesai",
      "sumber", "status", "catatan",
      "status_diubah_oleh_id" AS "statusDiubahOlehId", "status_diubah_pada" AS "statusDiubahPada"
    FROM "anggota_tim"
    WHERE "id" = ${id}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

/**
 * Keanggotaan (aktif DAN berakhir) pada tim yang sudah dihapus tetapi belum
 * punya entri TIM_DIHAPUS, dikelompokkan per tim (issue #58). Tim yang dihapus
 * SEBELUM feed mencatat penghapusan tim (atau sebelum fan-out mencakup riwayat)
 * tidak akan pernah mendapat TIM_DIHAPUS dari jalur normal; snapshot sudah
 * menyembunyikannya, jadi tanpa pengisian ini konsumen yang pernah menarik
 * keanggotaannya menyimpan salinan selamanya.
 */
async function findDeletedTimMembershipsWithoutMarker(prisma: PrismaClient): Promise<Map<string, string[]>> {
  const memberships = await prisma.anggotaTim.findMany({
    where: { tim: { deletedAt: { not: null } } },
    select: { id: true, timId: true },
  });
  const marked = await prisma.syncTimMembershipChange.findMany({
    where: { changeType: 'TIM_DIHAPUS', anggotaTimId: { in: memberships.map((row) => row.id) } },
    select: { anggotaTimId: true },
  });
  const markedIds = new Set(marked.map((row) => row.anggotaTimId));
  const byTim = new Map<string, string[]>();
  for (const row of memberships) {
    if (markedIds.has(row.id)) continue;
    byTim.set(row.timId, [...(byTim.get(row.timId) ?? []), row.id]);
  }
  return byTim;
}

/**
 * Tulis TIM_DIHAPUS untuk keanggotaan (aktif maupun berakhir) yang belum
 * bertanda pada satu tim terhapus. Urutan lock tim → kursor (sama dengan hapus
 * tim/impor): baris tim dikunci mode `write` lebih dulu sehingga backfill
 * konkuren pada tim yang sama menunggu dan menemukan keanggotaan sudah bertanda
 * saat giliran mereka.
 */
async function backfillDeletedTim(prisma: PrismaClient, timId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const tim = await lockTimRow(tx, timId, 'write');
    if (!tim?.deletedAt) return 0;
    const memberships = await tx.anggotaTim.findMany({ where: { timId }, select: { id: true } });
    const marked = await tx.syncTimMembershipChange.findMany({
      where: { changeType: 'TIM_DIHAPUS', anggotaTimId: { in: memberships.map((row) => row.id) } },
      select: { anggotaTimId: true },
    });
    const markedIds = new Set(marked.map((row) => row.anggotaTimId));
    const pending = memberships.map((row) => row.id).filter((id) => !markedIds.has(id));
    if (pending.length === 0) return 0;
    const cursors = await recordTimTeamChange(tx, { changeType: 'TIM_DIHAPUS', timId, anggotaTimIds: pending });
    return cursors.length;
  });
}

/**
 * Jalankan backfill satu kali. `dryRun` hanya menghitung baris yang AKAN
 * diisi tanpa menulis apa pun — dipakai mode `preflight` skrip CLI.
 */
export async function backfillTimMembershipChanges(
  prisma: PrismaClient,
  options: { dryRun?: boolean } = {},
): Promise<BackfillTimMembershipChangesResult> {
  // SyncTimMembershipChange tidak punya relasi Prisma ke AnggotaTim (lihat
  // komentar modelnya di schema.prisma), jadi baris yang "belum punya entri"
  // dihitung manual: kumpulan anggotaTimId yang sudah tercatat, dikurangi
  // dari seluruh baris AnggotaTim (termasuk yang sudah soft delete/berakhir).
  const recorded = await prisma.syncTimMembershipChange.findMany({
    select: { anggotaTimId: true },
    distinct: ['anggotaTimId'],
  });
  const recordedIds = new Set(recorded.map((row) => row.anggotaTimId));

  // Hanya `id` yang dibutuhkan untuk menentukan kandidat — state aktual selalu dibaca
  // ULANG di dalam transaksi per-baris (lihat `lockCurrentMembership`), bukan dari sini.
  const allMemberships = await prisma.anggotaTim.findMany({ select: { id: true, timId: true } });
  const missing = allMemberships.filter((row) => !recordedIds.has(row.id));

  if (options.dryRun) {
    // Keanggotaan tanpa entri pada tim terhapus akan mendapat TAMBAH/KELUAR (di atas) LALU TIM_DIHAPUS.
    const pendingByTim = await findDeletedTimMembershipsWithoutMarker(prisma);
    const timDihapus = [...pendingByTim.values()].reduce((sum, ids) => sum + ids.length, 0);
    return {
      scanned: allMemberships.length,
      inserted: missing.length,
      skipped: allMemberships.length - missing.length,
      timDihapus,
    };
  }

  let inserted = 0;
  for (const candidate of missing) {
    // Transaksi per baris: lihat dokumentasi modul di atas untuk urutan lock yang wajib
    // dijaga (membership-row lock → existing-event check → cursor lock).
    const wrote = await prisma.$transaction(async (tx) => {
      // Baris TIM dikunci lebih dulu (urutan global tim → anggota → kursor): hapus/ubah tim yang
      // sedang berjalan menunggu atau ditunggu di sini, bukan di tengah kunci anggota (lihat
      // `tim-row-lock.ts` — kunci anggota FOR UPDATE bentrok dengan FOR KEY SHARE entri TIM_*).
      await lockTimRow(tx, candidate.timId, 'share');
      const current = await lockCurrentMembership(tx, candidate.id);
      if (!current) return false; // baris sudah tidak ada lagi (tidak terjadi lewat soft delete normal, tetap dijaga aman)
      const already = await tx.syncTimMembershipChange.findFirst({
        where: { anggotaTimId: current.id },
        select: { id: true },
      });
      if (already) return false;
      await recordTimMembershipChange(tx, {
        changeType: backfillChangeType(current),
        membership: current,
      });
      return true;
    });
    if (wrote) inserted += 1;
  }

  // Setelah TAMBAH/KELUAR: TIM_DIHAPUS harus berkursor LEBIH BESAR dari entri keanggotaannya.
  let timDihapus = 0;
  for (const timId of (await findDeletedTimMembershipsWithoutMarker(prisma)).keys()) {
    timDihapus += await backfillDeletedTim(prisma, timId);
  }

  return { scanned: allMemberships.length, inserted, skipped: allMemberships.length - inserted, timDihapus };
}
