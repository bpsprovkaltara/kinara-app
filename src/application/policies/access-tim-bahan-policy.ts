/**
 * Modul: Policy: access-tim-bahan-policy.ts
 * Tanggung jawab: Kebijakan otorisasi akses bahan Tim.
 *   - Lampir/lepas bahan diizinkan untuk semua anggota aktif Tim (bukan hanya ketua).
 *   - Admin (Kepala/Bagian Umum) selalu diizinkan.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

export type TimBahanAccessDecision = {
  allowed: boolean;
  reason?: string;
};

/**
 * Mengevaluasi apakah pegawai boleh mengelola bahan pada tim tertentu.
 * Syarat: anggota aktif tim (tidak soft-deleted) atau admin organisasi.
 */
export async function evaluateTimBahanAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  timId: string,
): Promise<TimBahanAccessDecision> {
  // Cek role admin — admin selalu boleh
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  if (isAdminRole(pegawai?.role)) {
    return { allowed: true };
  }

  // Cek keanggotaan aktif (tidak soft-deleted) di tim
  const membership = await prisma.anggotaTim.findFirst({
    where: { timId, pegawaiId, deletedAt: null },
    select: { id: true },
  });

  if (!membership) {
    return { allowed: false, reason: 'Bukan anggota tim ini' };
  }

  return { allowed: true };
}
