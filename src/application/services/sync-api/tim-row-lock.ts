/**
 * Modul: kunci baris `tim` untuk semua pintu tulis yang menyentuh tim atau
 * keanggotaannya (issue #58). Urutan lock GLOBAL untuk Sync API tim:
 *
 *   baris `tim`  →  baris `anggota_tim`  →  kursor changes
 *
 * Setiap pintu tulis mengunci baris tim LEBIH DULU (sebelum membaca keadaan tim
 * atau menulis keanggotaannya), sehingga:
 *  - ubah/hapus tim yang membandingkan nilai sebelum-sesudah tidak bisa
 *    ditimpa tulisan lain di antara baca dan tulis (tanpa kunci, rename B yang
 *    commit di tengah rename A membuat A memakai pembanding basi dan entri
 *    perubahan hilang);
 *  - impor/tambah anggota tidak bisa menulis keanggotaan pada tim yang sedang
 *    dihapus (INSERT `anggota_tim` hanya mengambil FOR KEY SHARE pada baris tim
 *    lewat FK — tidak bentrok dengan UPDATE `deleted_at` yang mengambil
 *    FOR NO KEY UPDATE — jadi tanpa kunci eksplisit hapus tim bisa commit
 *    lebih dulu lalu TAMBAH tercatat sesudah penghapusan);
 *  - backfill tidak memegang baris anggota (FOR UPDATE) sambil menunggu kursor
 *    yang dipegang pencatat TIM_DIUBAH/TIM_DIHAPUS yang butuh FOR KEY SHARE
 *    pada baris anggota yang sama (deadlock 40P01).
 *
 * Dua mode: `write` (FOR NO KEY UPDATE) untuk yang mengubah tim atau menulis
 * keanggotaan secara massal (ubah/hapus tim, impor KIPAPP); `share`
 * (FOR SHARE) untuk penulis keanggotaan tunggal yang hanya butuh jaminan tim
 * tidak berubah/terhapus selama transaksinya (tambah anggota manual,
 * backfill). `write` sengaja bukan FOR UPDATE agar tidak bentrok dengan
 * FOR KEY SHARE dari FK entri changes. `share` vs `share` tidak saling
 * menunggu; `share` vs `write` saling menunggu.
 */
import type { TeamMembershipWriterClient } from '@/application/services/team-membership-writer';

/** Status tim pada saat dikunci (keadaan TERKINI, bukan hasil baca sebelum lock). */
export interface LockedTim {
  deletedAt: Date | null;
}

/** Kunci baris tim `id` untuk dibaca/ditulis bersama keanggotaannya. `null` bila tim tidak ada. */
export async function lockTimRow(
  client: TeamMembershipWriterClient,
  id: string,
  mode: 'share' | 'write',
): Promise<LockedTim | null> {
  const rows =
    mode === 'share'
      ? await client.$queryRaw<LockedTim[]>`
          SELECT "deleted_at" AS "deletedAt" FROM "tim" WHERE "id" = ${id} FOR SHARE
        `
      : await client.$queryRaw<LockedTim[]>`
          SELECT "deleted_at" AS "deletedAt" FROM "tim" WHERE "id" = ${id} FOR NO KEY UPDATE
        `;
  return rows[0] ?? null;
}

/** Seperti `lockTimRow` mode `write`, dicari lewat ID KIPAPP (impor tidak tahu ID lokal sebelum membaca). */
export async function lockTimRowByKipappId(
  client: TeamMembershipWriterClient,
  kipappTimId: string,
): Promise<LockedTim | null> {
  const rows = await client.$queryRaw<LockedTim[]>`
    SELECT "deleted_at" AS "deletedAt" FROM "tim" WHERE "kipapp_tim_id" = ${kipappTimId} FOR NO KEY UPDATE
  `;
  return rows[0] ?? null;
}
