/**
 * Modul: Policy: access-bahan-policy.ts
 * Tanggung jawab: Otorisasi akses objek bahan (read/update/delete).
 * Aturan: PPK/ADMIN_HR boleh semua; scope PERSONAL hanya creator;
 *   scope UNIT: creator ATAU anggota aktif tim yang melampirkan bahan itu.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type BahanAccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isCreator: boolean; isAdmin: boolean };
};

const ADMIN_ROLES = ['PPK', 'ADMIN_HR'];

/**
 * Mengevaluasi apakah pegawai boleh mengakses objek bahan (read/update/delete).
 *
 * Catatan semantic creator: kolom `Bahan.createdById` menyimpan **User id**
 * (diisi dari `session.user.id` saat POST /api/v1/bahan), sehingga kecocokan
 * creator dibandingkan terhadap `sessionUserId`, bukan `pegawaiId`.
 *
 * Keterbatasan (plan 003): untuk scope UNIT, keanggotaan hanya dicek terhadap
 * tim yang ter-link via `timLinks`. Anggota RK Anggota dari proyek/kegiatan
 * ter-link belum dicek — perluasan cukup menambah cabang di bawah.
 */
export async function evaluateBahanAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  sessionUserId: string,
  bahanId: string,
): Promise<BahanAccessDecision> {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  if (ADMIN_ROLES.includes(pegawai?.role ?? '')) {
    return { allowed: true, context: { isCreator: false, isAdmin: true } };
  }

  // Traversal wajib memfilter soft delete pada bahan, tim ter-link,
  // dan keanggotaan tim (invariant soft delete).
  const bahan = await prisma.bahan.findFirst({
    where: { id: bahanId, deletedAt: null },
    select: {
      createdById: true,
      scope: true,
      timLinks: {
        where: { tim: { deletedAt: null } },
        select: {
          tim: {
            select: {
              anggota: {
                where: { pegawaiId, deletedAt: null },
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  if (!bahan) {
    return { allowed: false, reason: 'Bahan not found' };
  }

  const isCreator = bahan.createdById != null && bahan.createdById === sessionUserId;

  if (bahan.scope === 'PERSONAL') {
    return isCreator
      ? { allowed: true, context: { isCreator: true, isAdmin: false } }
      : { allowed: false, reason: 'Forbidden' };
  }

  // scope UNIT: creator ATAU anggota aktif salah satu tim ter-link.
  const isLinkedTimMember = bahan.timLinks.some(
    (link) => (link.tim.anggota.length ?? 0) > 0,
  );
  const allowed = isCreator || isLinkedTimMember;

  return {
    allowed,
    reason: allowed ? undefined : 'Forbidden',
    context: { isCreator, isAdmin: false },
  };
}
