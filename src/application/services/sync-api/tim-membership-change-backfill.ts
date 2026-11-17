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
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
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

  const allMemberships = await prisma.anggotaTim.findMany({
    select: {
      id: true,
      timId: true,
      pegawaiId: true,
      isKetua: true,
      createdAt: true,
      updatedAt: true,
      deletedAt: true,
      tanggalMulai: true,
      tanggalSelesai: true,
      sumber: true,
      status: true,
      catatan: true,
      statusDiubahOlehId: true,
      statusDiubahPada: true,
    },
  });
  const missing = allMemberships.filter((row) => !recordedIds.has(row.id));

  if (options.dryRun) {
    return { scanned: allMemberships.length, inserted: missing.length, skipped: allMemberships.length - missing.length };
  }

  let inserted = 0;
  for (const row of missing) {
    // Transaksi per baris + pengecekan ulang di dalamnya: aman dari baris yang
    // sudah terisi oleh pemanggilan fungsi ini sebelumnya (idempoten antar-run).
    const wrote = await prisma.$transaction(async (tx) => {
      const already = await tx.syncTimMembershipChange.findFirst({
        where: { anggotaTimId: row.id },
        select: { id: true },
      });
      if (already) return false;
      await recordTimMembershipChange(tx, {
        changeType: backfillChangeType(row),
        membership: row as TeamMembershipRecord,
      });
      return true;
    });
    if (wrote) inserted += 1;
  }

  return { scanned: allMemberships.length, inserted, skipped: allMemberships.length - inserted };
}
