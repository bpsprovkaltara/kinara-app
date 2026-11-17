/**
 * Modul: pencatat perubahan keanggotaan tim untuk feed "changes" Sync API
 * (issue #56). Dipanggil DI DALAM transaksi database yang sama dengan mutasi
 * dari jalur manual (tambah/keluar/ubah peran lewat
 * `PrismaAnggotaTimRepository`, use case `AddAnggotaTim`/`UpdateAnggotaTim`/
 * `RemoveAnggotaTim`) dan ubah status lapangan (issue #54,
 * `PrismaAnggotaTimRepository.updateStatus`), DAN SEJAK issue #57 oleh impor
 * KIPAPP `tim_matriks` (`kipapp-resolvers.ts`: buka, ubah sumber/peran, dan
 * akhiri keanggotaan — lihat komentar `upsertAnggotaTim` di sana untuk alasan
 * "berubah sumber" dan "berubah peran" berbagi changeType `UBAH_PERAN`).
 * Ketua otomatis saat `PrismaTimRepository.create` SENGAJA TIDAK memakai
 * modul ini — di luar scope issue #56/#57.
 *
 * Jaminan "urutan kursor sama dengan urutan commit" (acceptance issue #56):
 * kursor diambil dengan `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`
 * pada satu baris counter singleton (`sync_tim_membership_change_cursor`,
 * id tetap 1). Baris target UPDATE/INSERT-conflict yang sama mendapat row
 * lock eksklusif PostgreSQL yang ditahan sampai transaksi pemanggil
 * commit atau rollback — transaksi lain yang mencoba mengambil kursor pada
 * baris counter yang sama akan BLOCK sampai transaksi pertama selesai.
 * Akibatnya: nilai kursor hanya pernah final (ter-commit) sesudah transaksi
 * kursor sebelumnya selesai duluan (commit, atau rollback dan nilainya
 * dipakai ulang) — tidak mungkin ada baris berkursor lebih kecil yang
 * commit SETELAH baris berkursor lebih besar. Pembaca feed changes boleh
 * memakai `WHERE cursor > checkpoint ORDER BY cursor ASC` tanpa risiko
 * "gap" dari transaksi lain yang masih berjalan (lihat
 * `tim-membership-changes.ts` dan uji dua koneksi database di
 * `tests/integration/api/sync-tim-changes-http.test.ts`).
 *
 * Tabel counter TIDAK diisi lewat seed migrasi — statement pertama memakai
 * UPSERT, jadi tabel boleh kosong (termasuk setelah cleanup antar-file test)
 * dan tetap berfungsi, dengan nilai awal otomatis 1.
 */
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import type { TeamMembershipWriterClient, TeamMembershipRecord } from '@/application/services/team-membership-writer';

export type TimMembershipChangeType = 'TAMBAH' | 'KELUAR' | 'UBAH_PERAN' | 'UBAH_STATUS';

/** Keadaan lengkap AnggotaTim pada saat mutasi, diserialisasi (ISO string). */
export interface TimMembershipChangeState {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  tanggalMulai: string;
  tanggalSelesai: string | null;
  sumber: 'MANUAL' | 'KIPAPP';
  status: 'SESUAI' | 'TIDAK_AKTIF';
  catatan: string | null;
  deletedAt: string | null;
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

/** Ambil kursor berikutnya secara atomik (lihat dokumentasi modul di atas). */
async function nextChangeCursor(client: TeamMembershipWriterClient): Promise<bigint> {
  const rows = await client.$queryRaw<{ value: bigint }[]>`
    INSERT INTO "sync_tim_membership_change_cursor" ("id", "value") VALUES (1, 1)
    ON CONFLICT ("id") DO UPDATE SET "value" = "sync_tim_membership_change_cursor"."value" + 1
    RETURNING "value"
  `;
  const value = rows[0]?.value;
  if (value === undefined) {
    throw new Error('Gagal mengambil kursor perubahan keanggotaan tim berikutnya');
  }
  return value;
}

/**
 * Nilai kursor tertinggi yang sudah ter-commit — "high-water mark" aman
 * untuk validasi batas cursor (changes) dan titik awal snapshot (issue #56
 * AC4/AC5). Plain SELECT di bawah READ COMMITTED hanya melihat nilai yang
 * sudah commit (transaksi lain yang masih memegang lock belum terlihat),
 * jadi nilai ini tidak pernah "mendahului" kenyataan yang sudah commit.
 * `0` bila belum pernah ada perubahan tercatat (tabel counter masih kosong).
 */
export async function readCurrentChangeCursor(client: TeamMembershipWriterClient): Promise<bigint> {
  const rows = await client.$queryRaw<{ value: bigint }[]>`
    SELECT "value" FROM "sync_tim_membership_change_cursor" WHERE "id" = 1
  `;
  return rows[0]?.value ?? BigInt(0);
}

function serializeMembership(membership: TeamMembershipRecord): TimMembershipChangeState {
  return {
    id: membership.id,
    timId: membership.timId,
    pegawaiId: membership.pegawaiId,
    isKetua: membership.isKetua,
    tanggalMulai: iso(membership.tanggalMulai)!,
    tanggalSelesai: iso(membership.tanggalSelesai),
    sumber: membership.sumber,
    status: membership.status,
    catatan: membership.catatan,
    deletedAt: iso(membership.deletedAt),
  };
}

export interface RecordTimMembershipChangeInput {
  changeType: TimMembershipChangeType;
  membership: TeamMembershipRecord;
}

/**
 * Catat satu entri perubahan untuk satu mutasi keanggotaan tim. HARUS
 * dipanggil di dalam transaksi yang sama dengan mutasi itu sendiri (lewat
 * `client` berupa `Prisma.TransactionClient`) — bila transaksi rollback,
 * entri ini ikut rollback (acceptance issue #56: "bila mutasi gagal, entri
 * tidak ada").
 */
export async function recordTimMembershipChange(
  client: TeamMembershipWriterClient,
  input: RecordTimMembershipChangeInput,
): Promise<bigint> {
  const cursor = await nextChangeCursor(client);
  await client.syncTimMembershipChange.create({
    data: {
      cursor,
      anggotaTimId: input.membership.id,
      timId: input.membership.timId,
      pegawaiId: input.membership.pegawaiId,
      changeType: input.changeType,
      state: serializeMembership(input.membership) as unknown as Prisma.InputJsonValue,
    },
  });
  return cursor;
}
