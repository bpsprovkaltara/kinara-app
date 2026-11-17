/**
 * Modul: Pintu tulis tunggal keanggotaan tim (AnggotaTim).
 * Tanggung jawab: satu titik tulis untuk tambah anggota, ubah peran (ketua),
 *   dan keluarkan anggota. Dipakai oleh use case tim
 *   (`AddAnggotaTim`/`UpdateAnggotaTim`/`RemoveAnggotaTim` lewat
 *   `PrismaAnggotaTimRepository`), pembuatan tim (`PrismaTimRepository.create`,
 *   ketua otomatis jadi anggota pertama), dan impor KIPAPP `tim_matriks`
 *   (`kipapp-resolvers.ts`: buka, ubah sumber/peran, dan akhiri keanggotaan).
 *
 * Menerima `PrismaClient` biasa atau `Prisma.TransactionClient` (bentuk model
 * identik) agar pemanggil bisa menyertakan tulisan ini di dalam
 * `prisma.$transaction()` miliknya sendiri — lihat AGENTS.md: operasi atomik
 * memakai transaksi di repository/service, bukan di route.
 *
 * Keanggotaan tim sebagai riwayat periode (ADR 0003): menambah anggota
 * mengisi `tanggalMulai` = "hari ini" pada zona waktu `UnitKerja` pemilik
 * tim (fallback `DEFAULT_UNIT_KERJA_TIMEZONE` bila tim tanpa unitKerjaId),
 * dan `sumber` (MANUAL/KIPAPP). Mengeluarkan anggota mengisi `tanggalSelesai`
 * dan `deletedAt` BERSAMAAN (satu tanggal yang sama) — baris tetap tersimpan
 * sebagai riwayat, dan konvensi filter `deletedAt: null` yang sudah dipakai
 * di seluruh policy akses (`team-membership.ts`, `access-tim-policy.ts`, dll.)
 * tetap valid tanpa perubahan apa pun di sana.
 */

import type { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';
import { DEFAULT_UNIT_KERJA_TIMEZONE, todayInTimezone } from '@/shared/utils/timezone';

/** Client Prisma biasa atau klien transaksi — keduanya mengekspos model yang sama. */
export type TeamMembershipWriterClient = PrismaClient | Prisma.TransactionClient;

export interface AddTeamMembershipInput {
  timId: string;
  pegawaiId: string;
  isKetua?: boolean;
  /** Asal keanggotaan. Bawaan `MANUAL`; impor KIPAPP mengirim `'KIPAPP'` eksplisit. */
  sumber?: 'MANUAL' | 'KIPAPP';
}

export interface TeamMembershipRecord {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  tanggalMulai: Date;
  tanggalSelesai: Date | null;
  sumber: 'MANUAL' | 'KIPAPP';
  status: 'SESUAI' | 'TIDAK_AKTIF';
  catatan: string | null;
  /** Siapa dan kapan status/catatan terakhir diubah (issue #54). */
  statusDiubahOlehId: string | null;
  statusDiubahPada: Date | null;
}

/**
 * Zona waktu `UnitKerja` pemilik tim, atau `DEFAULT_UNIT_KERJA_TIMEZONE`
 * bila tim tanpa `unitKerjaId`, unit tanpa `timezone`, atau tim tidak
 * ditemukan (baris sedang dibuat di transaksi yang sama — pemanggil tetap
 * harus memberi `timId` valid pada akhir transaksi).
 */
async function resolveUnitKerjaTimezone(
  client: TeamMembershipWriterClient,
  timId: string,
): Promise<string> {
  const tim = await client.tim.findUnique({
    where: { id: timId },
    select: { unitKerja: { select: { timezone: true } } },
  });
  return tim?.unitKerja?.timezone ?? DEFAULT_UNIT_KERJA_TIMEZONE;
}

/**
 * Tambah anggota baru ke tim. Pemanggil bertanggung jawab memvalidasi
 * duplikasi (pegawai sudah jadi anggota aktif) sebelum memanggil ini.
 * `tanggalMulai` dihitung di sini dari zona waktu unit kerja tim — bukan
 * tanggung jawab pemanggil — supaya satu pintu tulis selalu konsisten.
 */
export async function addTeamMembership(
  client: TeamMembershipWriterClient,
  input: AddTeamMembershipInput,
): Promise<TeamMembershipRecord> {
  const timezone = await resolveUnitKerjaTimezone(client, input.timId);
  const tanggalMulai = todayInTimezone(timezone);

  return client.anggotaTim.create({
    data: {
      timId: input.timId,
      pegawaiId: input.pegawaiId,
      isKetua: input.isKetua ?? false,
      sumber: input.sumber ?? 'MANUAL',
      tanggalMulai,
    },
  });
}

/** Ubah asal keanggotaan tanpa menyentuh status lapangan atau catatan. */
export async function setTeamMembershipSource(
  client: TeamMembershipWriterClient,
  id: string,
  sumber: 'MANUAL' | 'KIPAPP',
): Promise<TeamMembershipRecord> {
  return client.anggotaTim.update({
    where: { id },
    data: { sumber },
  });
}

/** Ubah peran (isKetua) anggota tim yang sudah ada. */
export async function changeTeamMembershipRole(
  client: TeamMembershipWriterClient,
  id: string,
  isKetua: boolean,
): Promise<TeamMembershipRecord> {
  return client.anggotaTim.update({
    where: { id },
    data: { isKetua },
  });
}

/**
 * Input ubah status lapangan + catatan (issue #54). `statusDiubahOlehId`
 * adalah Pegawai.id aktor (kolom audit baris); `actorUserId` adalah User.id
 * aktor untuk `ActivityLog.actorId` (model itu mengacu ke User, bukan Pegawai).
 */
export interface ChangeTeamMembershipStatusInput {
  status: 'SESUAI' | 'TIDAK_AKTIF';
  catatan?: string | null;
  statusDiubahOlehId: string;
  actorUserId: string;
}

/**
 * Ubah status lapangan + catatan anggota tim, dan tulis satu baris
 * ActivityLog (issue #54). Menerima `PrismaClient` biasa atau
 * `Prisma.TransactionClient` seperti fungsi lain di modul ini — pemanggil
 * (`PrismaAnggotaTimRepository.updateStatus`) membungkus pemanggilan ini
 * dalam `prisma.$transaction()` supaya update status dan ActivityLog atomik
 * (AGENTS.md: operasi atomik di repository/service, bukan di sini — fungsi
 * ini sendiri tidak membuka transaksi baru agar tetap bisa disusun di dalam
 * transaksi pemanggil lain, konsisten dengan `addTeamMembership` dkk).
 */
export async function changeTeamMembershipStatus(
  client: TeamMembershipWriterClient,
  id: string,
  input: ChangeTeamMembershipStatusInput,
): Promise<TeamMembershipRecord> {
  const existing = await client.anggotaTim.findUniqueOrThrow({
    where: { id },
    select: { status: true },
  });

  const updated = await client.anggotaTim.update({
    where: { id },
    data: {
      status: input.status,
      catatan: input.catatan ?? null,
      statusDiubahOlehId: input.statusDiubahOlehId,
      statusDiubahPada: new Date(),
    },
  });

  await client.activityLog.create({
    data: {
      entityType: 'anggota_tim',
      entityId: id,
      actorId: input.actorUserId,
      verb: 'update_status',
      field: 'status',
      oldValue: existing.status,
      newValue: input.status,
      comment: input.catatan ?? null,
      epoch: Date.now(),
    },
  });

  return updated;
}

/**
 * Keluarkan anggota tim: isi `tanggalSelesai` dan `deletedAt` BERSAMAAN,
 * dengan tanggal yang sama (ADR 0003) — soft delete seperti biasa
 * (`deletedAt`, invariant AGENTS.md), ditambah `tanggalSelesai` sebagai
 * metadata riwayat yang selalu konsisten dengannya (CHECK constraint
 * database menolak bila hanya salah satu terisi). Baris tetap tersimpan,
 * bukan hard delete.
 *
 * Mengembalikan baris setelah diubah (bukan `void`) agar pemanggil jalur
 * manual bisa mencatat keadaan akhirnya ke feed changes Sync API (issue #56,
 * `tim-membership-change-writer.ts`) tanpa query balik.
 */
export async function removeTeamMembership(
  client: TeamMembershipWriterClient,
  id: string,
): Promise<TeamMembershipRecord> {
  const existing = await client.anggotaTim.findUniqueOrThrow({
    where: { id },
    select: { timId: true },
  });
  const timezone = await resolveUnitKerjaTimezone(client, existing.timId);
  const tanggalSelesai = todayInTimezone(timezone);

  // Keduanya terisi dalam SATU update (atomik): tanggalSelesai = tanggal
  // kalender "hari ini" pada zona unit kerja (riwayat), deletedAt = timestamp
  // presisi penuh seperti soft delete biasa (audit). CHECK constraint hanya
  // menuntut keduanya non-null bersamaan, bukan nilai yang identik.
  return client.anggotaTim.update({
    where: { id },
    data: { tanggalSelesai, deletedAt: new Date() },
  });
}
