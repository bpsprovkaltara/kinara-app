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
 * existing-event check → cursor lock.
 */
import type { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';
import {
  recordTimMembershipChange,
  type TimMembershipChangeType,
} from '@/application/services/sync-api/tim-membership-change-writer';
import type { TeamMembershipRecord } from '@/application/services/team-membership-writer';

export interface BackfillTimMembershipChangesResult {
  /** Jumlah baris AnggotaTim yang diperiksa (punya entri atau tidak). */
  scanned: number;
  /** Jumlah entri baru yang ditulis pada pemanggilan ini. */
  inserted: number;
  /** Jumlah baris yang dilewati karena sudah punya entri. */
  skipped: number;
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
  const allMemberships = await prisma.anggotaTim.findMany({ select: { id: true } });
  const missing = allMemberships.filter((row) => !recordedIds.has(row.id));

  if (options.dryRun) {
    return { scanned: allMemberships.length, inserted: missing.length, skipped: allMemberships.length - missing.length };
  }

  let inserted = 0;
  for (const candidate of missing) {
    // Transaksi per baris: lihat dokumentasi modul di atas untuk urutan lock yang wajib
    // dijaga (membership-row lock → existing-event check → cursor lock).
    const wrote = await prisma.$transaction(async (tx) => {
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

  return { scanned: allMemberships.length, inserted, skipped: allMemberships.length - inserted };
}
