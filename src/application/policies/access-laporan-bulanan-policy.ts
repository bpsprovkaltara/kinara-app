/**
 * Modul: Policy: access-laporan-bulanan-policy.ts
 * Tanggung jawab: Kebijakan otorisasi akses laporan bulanan.
 *
 * Aturan otorisasi:
 *   - Admin (Kepala/Bagian Umum): akses penuh ke semua laporan.
 *   - scope TIM: ketua tim ybs atau atasan unit dapat mengakses.
 *   - scope PEGAWAI: pegawai pemilik laporan, ketua tim mereka, atau atasan unit.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { LaporanScope } from '@/core/entities/LaporanBulanan';
import { AccessDecision } from './access-rk-anggota-policy';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Role yang memiliki akses admin penuh. */
/**
 * Evaluasi kebijakan akses laporan bulanan.
 * @param prisma PrismaClient instance.
 * @param pegawaiId ID pegawai yang meminta akses.
 * @param scope Scope laporan (TIM atau PEGAWAI).
 * @param timId Tim ID (jika scope TIM).
 * @param targetPegawaiId Pegawai ID pemilik laporan (jika scope PEGAWAI).
 */
export async function evaluateLaporanBulananAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  scope: LaporanScope,
  timId?: string | null,
  targetPegawaiId?: string | null,
): Promise<AccessDecision> {
  // Cek admin role (bypass semua cek)
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = isAdminRole(pegawai?.role);
  if (isAdmin) {
    return {
      allowed: true,
      context: { isOwner: true, isKetua: true, isAdmin: true },
    };
  }

  if (scope === 'TIM' && timId) {
    // Cek apakah pegawai adalah anggota tim ybs
    const membership = await prisma.anggotaTim.findFirst({
      where: { timId, pegawaiId, deletedAt: null },
      select: { isKetua: true },
    });

    if (!membership) {
      return { allowed: false, reason: 'Bukan anggota tim ini' };
    }

    const isKetua = membership.isKetua;
    // Ketua tim dan admin sudah handled; anggota biasa tidak bisa lihat laporan tim
    // (hanya ketua dan admin yang dapat melihat laporan tim secara penuh)
    return {
      allowed: isKetua,
      reason: isKetua ? undefined : 'Hanya ketua tim yang dapat melihat laporan tim',
      context: { isOwner: false, isKetua, isAdmin: false },
    };
  }

  if (scope === 'PEGAWAI' && targetPegawaiId) {
    // Pemilik laporan dapat mengakses miliknya sendiri
    if (pegawaiId === targetPegawaiId) {
      return {
        allowed: true,
        context: { isOwner: true, isKetua: false, isAdmin: false },
      };
    }

    // Ketua tim dari tim yang mana pegawai adalah anggotanya
    const targetAnggotaTim = await prisma.anggotaTim.findFirst({
      where: {
        pegawaiId: targetPegawaiId,
        deletedAt: null,
        tim: {
          anggota: { some: { pegawaiId, isKetua: true, deletedAt: null } },
        },
      },
    });

    if (targetAnggotaTim) {
      return {
        allowed: true,
        context: { isOwner: false, isKetua: true, isAdmin: false },
      };
    }

    return { allowed: false, reason: 'Akses ditolak' };
  }

  return { allowed: false, reason: 'Parameter akses tidak lengkap' };
}

/**
 * Batas visibilitas daftar laporan untuk non-admin, setara dengan
 * `evaluateLaporanBulananAccessPolicy` per laporan: laporan TIM dari tim yang
 * diketuai, serta laporan PEGAWAI milik sendiri atau milik anggota tim yang
 * diketuai. Admin (Kepala/Bagian Umum) tidak memakai fungsi ini.
 */
export async function getLaporanBulananVisibility(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<{ timIds: string[]; pegawaiIds: string[] }> {
  const ketuaOf = await prisma.anggotaTim.findMany({
    where: { pegawaiId, isKetua: true, deletedAt: null },
    select: { timId: true },
  });
  const timIds = ketuaOf.map((m) => m.timId);
  const members = timIds.length
    ? await prisma.anggotaTim.findMany({
        where: { timId: { in: timIds }, deletedAt: null },
        select: { pegawaiId: true },
      })
    : [];
  return { timIds, pegawaiIds: [...new Set([pegawaiId, ...members.map((m) => m.pegawaiId)])] };
}
