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

/** Tipe perubahan level TIM (bukan keanggotaan) di feed changes Sync API (issue #58). */
export type TimTeamChangeType = 'TIM_DIUBAH' | 'TIM_DIHAPUS';

/** Snapshot tim yang disertakan dalam entri TIM_DIUBAH/TIM_DIHAPUS. */
export interface TimTeamChangeSnapshot {
  id: string;
  name: string;
  unitKerja: { id: string; name: string; code: string } | null;
  periode: { id: string; name: string; year: number } | null;
  deletedAt: string | null;
}

export interface RecordTimTeamChangeInput {
  changeType: TimTeamChangeType;
  timId: string;
  /**
   * Batasi ke keanggotaan tertentu. Hanya dipakai pengisian satu kali
   * (`tim-membership-change-backfill.ts`) supaya keanggotaan yang sudah punya
   * entri tidak digandakan; jalur normal tidak mengisinya (semua keanggotaan
   * tim, aktif maupun berakhir).
   */
  anggotaTimIds?: string[];
}

function serializeTimSnapshot(tim: {
  id: string;
  name: string;
  deletedAt: Date | null;
  unitKerja: { id: string; name: string; code: string } | null;
  periode: { id: string; name: string; year: number } | null;
}): TimTeamChangeSnapshot {
  return {
    id: tim.id,
    name: tim.name,
    unitKerja: tim.unitKerja ? { id: tim.unitKerja.id, name: tim.unitKerja.name, code: tim.unitKerja.code } : null,
    periode: tim.periode ? { id: tim.periode.id, name: tim.periode.name, year: tim.periode.year } : null,
    deletedAt: iso(tim.deletedAt),
  };
}

/**
 * Catat satu entri perubahan UNTUK SETIAP keanggotaan tim ini — AKTIF maupun
 * yang sudah berakhir/terhapus (issue #58 AC1/AC2, keputusan pengguna): ubah
 * nama/unit kerja/periode, atau hapus tim, harus tampak sebagai perubahan pada
 * semua keanggotaannya — supaya salinan di konsumen (termasuk riwayat anggota
 * yang sudah keluar) tidak diam-diam menyimpang. Keadaan keanggotaan ditulis
 * APA ADANYA: baris yang sudah berakhir tetap membawa `tanggalSelesai` dan
 * `deletedAt` miliknya sendiri (bukan `deletedAt` tim) di `state`, sehingga
 * entri ini tidak "menghidupkan kembali" keanggotaan itu di konsumen. HARUS
 * dipanggil DI DALAM transaksi yang sama dengan mutasi Tim itu sendiri (pintu
 * tulis Tim: `PrismaTimRepository.update`/`softDelete`, dan `kipapp-resolvers.ts`
 * `upsertTim`) — bila transaksi rollback, seluruh entri yang dihasilkan di sini
 * ikut rollback.
 *
 * Pemanggil bertanggung jawab memastikan field konsumen-visible (nama/unit
 * kerja/periode) BENAR berubah sebelum memanggil ini — fungsi ini sendiri
 * tidak membandingkan before/after, supaya satu panggilan selalu berarti
 * "tulis entri sekarang" (konsisten dengan `recordTimMembershipChange`;
 * idempotensi "jangan tulis bila tidak benar-benar berubah" adalah
 * tanggung jawab pemanggil, bukan modul ini — lihat AGENTS.md: larangan
 * mencatat payload tidak berarti larangan membandingkan nilai, perbandingan
 * tetap di luar modul pencatat).
 *
 * Impor KIPAPP yang mengakhiri anggota DAN mengganti nama tim dalam satu
 * transaksi memanggil fungsi ini SESUDAH entri KELUAR dicatat (lihat
 * `kipapp-scope-tim-matriks.ts`), jadi baris yang baru berakhir itu dibaca
 * dalam keadaan berakhir dan urutan kursornya KELUAR → TIM_DIUBAH.
 *
 * **Kursor diambil LEBIH DULU, SEBELUM membaca Tim/daftar keanggotaan**
 * (review independen, issue #58, finding P1): fungsi ini membaca banyak
 * baris (`anggotaTim.findMany`) lalu menulis satu entri per baris itu —
 * beda dengan `recordTimMembershipChange` yang hanya menerima SATU baris
 * yang sudah pasti baris TERBARU (ditulis oleh pemanggil pada transaksi
 * yang sama, sesaat sebelumnya). Bila kursor diambil SETELAH `findMany`
 * (urutan lama), ada jendela waktu antara baca dan tulis tempat transaksi
 * LAIN yang memutasi keanggotaan tim ini bisa commit (baris baru/dihapus)
 * dengan kursor LEBIH KECIL dari kursor fungsi ini — padahal keanggotaan
 * itu TIDAK ikut tertangkap snapshot `memberships` (dibaca sebelum
 * komit itu, atau masih aktif saat baca tapi komit mengakhirinya terjadi setelah).
 * Akibatnya ada keanggotaan yang kehilangan entri TIM_DIUBAH/
 * TIM_DIHAPUS untuk mutasi Tim ini — salinan konsumen untuk baris itu
 * tidak akan pernah tahu Tim berubah (melanggar AC1/AC2: "SETIAP
 * keanggotaan"). Mengambil kursor DI AWAL mengunci baris counter
 * global (lihat dokumentasi modul di atas) SEBELUM baca — setiap transaksi
 * lain yang memutasi keanggotaan tim ini (yang SELALU memanggil
 * `recordTimMembershipChange`/`recordTimTeamChange` sebagai langkah
 * TERAKHIR sebelum commit, lihat AGENTS.md "satu pintu tulis") otomatis
 * BLOCK di langkah kursornya sendiri sampai transaksi ini selesai —
 * jendela baca-lalu-tulis yang rawan di atas tertutup. Aman dari deadlock:
 * baris yang mungkin perlu dikunci fungsi ini sendiri (Tim, AnggotaTim)
 * sudah SELALU ditulis oleh pemanggil SEBELUM transaksi mencapai titik
 * ini (lihat kipapp-scope-tim-matriks.ts/kipapp-scope-proyek.ts: flush
 * selalu di urutan TERAKHIR) — fungsi ini TIDAK PERNAH mengunci baris
 * model lain setelah memegang kursor, jadi tidak ada circular wait.
 * Lihat `tests/integration/sync-api/tim-team-change-cursor-lock-order.test.ts`.
 *
 * Syarat pemanggil: baris `tim` SUDAH dikunci di transaksi yang sama
 * (`tim-row-lock.ts`; urutan global tim → anggota_tim → kursor). Tanpa itu,
 * penulis lain bisa menyelipkan keanggotaan/ubahan tim di antara mutasi dan
 * pencatatan, dan entri INSERT di bawah (FK → anggota_tim, FOR KEY SHARE) bisa
 * deadlock dengan pemegang FOR UPDATE baris anggota (backfill).
 */
export async function recordTimTeamChange(
  client: TeamMembershipWriterClient,
  input: RecordTimTeamChangeInput,
): Promise<bigint[]> {
  const firstCursor = await nextChangeCursor(client);

  const tim = await client.tim.findUniqueOrThrow({
    where: { id: input.timId },
    include: { unitKerja: true, periode: true },
  });
  const timSnapshot = serializeTimSnapshot(tim);

  const memberships = await client.anggotaTim.findMany({
    where: {
      timId: input.timId,
      ...(input.anggotaTimIds ? { id: { in: input.anggotaTimIds } } : {}),
    },
    // Urutan deterministik → kursor antar-keanggotaan stabil dan teruji.
    orderBy: { id: 'asc' },
  });

  const cursors: bigint[] = [];
  for (let i = 0; i < memberships.length; i += 1) {
    const membership = memberships[i]!;
    // Kursor PERTAMA sudah diambil di atas (sebelum baca) — baris berikutnya
    // (bila ada) mengambil kursor baru seperti biasa, transaksi yang sama
    // sudah memegang lock baris counter sejak awal jadi tidak ada tunggu.
    const cursor = i === 0 ? firstCursor : await nextChangeCursor(client);
    await client.syncTimMembershipChange.create({
      data: {
        cursor,
        anggotaTimId: membership.id,
        timId: membership.timId,
        pegawaiId: membership.pegawaiId,
        changeType: input.changeType,
        state: {
          ...serializeMembership(membership),
          tim: timSnapshot,
        } as unknown as Prisma.InputJsonValue,
      },
    });
    cursors.push(cursor);
  }
  return cursors;
}
