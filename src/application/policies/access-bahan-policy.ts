/**
 * Modul: Policy: access-bahan-policy.ts
 * Tanggung jawab: Kebijakan baca dan ubah/hapus satu Bahan di pustaka rujukan.
 *
 * Aturan:
 * - PERSONAL: hanya pembuatnya yang boleh melihat dan mengubah — admin pun tidak,
 *   konsisten dengan filter daftar bahan. Route memetakan "tidak boleh melihat" ke 404.
 * - UNIT: semua yang login boleh melihat; ubah/hapus oleh pembuat, Kepala/Bagian Umum,
 *   atau ketua tim aktif di unit kerja bahan tersebut.
 * `createdById` adalah ID Pegawai (bukan ID User).
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Bagian Bahan yang dibutuhkan policy. */
export type BahanAccessTarget = {
  scope: string;
  createdById?: string | null;
  unitKerjaId: string;
};

/** True bila pegawai boleh melihat bahan; PERSONAL hanya untuk pembuatnya. */
export function canSeeBahan(pegawaiId: string | null, bahan: BahanAccessTarget): boolean {
  if (bahan.scope !== 'PERSONAL') return true;
  return pegawaiId !== null && bahan.createdById === pegawaiId;
}

/**
 * True bila pegawai boleh mengubah/menghapus bahan. Pemanggil diharapkan sudah
 * memeriksa `canSeeBahan` lebih dulu (PERSONAL milik orang lain → 404, bukan 403).
 */
export async function canEditBahan(
  prisma: PrismaClient,
  pegawaiId: string | null,
  bahan: BahanAccessTarget,
): Promise<boolean> {
  if (!pegawaiId) return false;
  if (bahan.createdById === pegawaiId) return true;
  if (bahan.scope === 'PERSONAL') return false;

  const pegawai = await prisma.pegawai.findUnique({ where: { id: pegawaiId }, select: { role: true } });
  if (isAdminRole(pegawai?.role)) return true;

  // Ketua tim aktif (tim belum dihapus dan isActive) di unit kerja bahan.
  const ketua = await prisma.anggotaTim.findFirst({
    where: {
      pegawaiId,
      isKetua: true,
      deletedAt: null,
      tim: { unitKerjaId: bahan.unitKerjaId, isActive: true, deletedAt: null },
    },
    select: { id: true },
  });
  return ketua !== null;
}
