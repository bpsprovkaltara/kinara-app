/**
 * Modul: Pintu tulis tunggal keanggotaan tim (AnggotaTim).
 * Tanggung jawab: satu titik tulis untuk tambah anggota, ubah peran (ketua),
 *   dan keluarkan anggota. Dipakai oleh use case tim
 *   (`AddAnggotaTim`/`UpdateAnggotaTim`/`RemoveAnggotaTim` lewat
 *   `PrismaAnggotaTimRepository`), pembuatan tim (`PrismaTimRepository.create`,
 *   ketua otomatis jadi anggota pertama), dan impor KIPAPP `tim_matriks`
 *   (`kipapp-resolvers.ts`).
 *
 * Menerima `PrismaClient` biasa atau `Prisma.TransactionClient` (bentuk model
 * identik) agar pemanggil bisa menyertakan tulisan ini di dalam
 * `prisma.$transaction()` miliknya sendiri — lihat AGENTS.md: operasi atomik
 * memakai transaksi di repository/service, bukan di route.
 */

import type { PrismaClient, Prisma } from '@/infrastructure/database/prisma/generated-client';

/** Client Prisma biasa atau klien transaksi — keduanya mengekspos model yang sama. */
export type TeamMembershipWriterClient = PrismaClient | Prisma.TransactionClient;

export interface AddTeamMembershipInput {
  timId: string;
  pegawaiId: string;
  isKetua?: boolean;
}

export interface TeamMembershipRecord {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/**
 * Tambah anggota baru ke tim. Pemanggil bertanggung jawab memvalidasi
 * duplikasi (pegawai sudah jadi anggota aktif) sebelum memanggil ini.
 */
export async function addTeamMembership(
  client: TeamMembershipWriterClient,
  input: AddTeamMembershipInput,
): Promise<TeamMembershipRecord> {
  return client.anggotaTim.create({
    data: {
      timId: input.timId,
      pegawaiId: input.pegawaiId,
      isKetua: input.isKetua ?? false,
    },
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
 * Keluarkan anggota tim lewat soft delete (mengisi `deletedAt`), bukan hard
 * delete — invariant soft delete AGENTS.md berlaku untuk model ini.
 */
export async function removeTeamMembership(
  client: TeamMembershipWriterClient,
  id: string,
): Promise<void> {
  await client.anggotaTim.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}
