/**
 * Modul: Policy: access-rk-anggota-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean; isAdmin: boolean };
};

/** Role yang memiliki akses penuh (bypass ownership check) */
export async function evaluateRKAnggotaAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<AccessDecision> {
  // Cek apakah user adalah admin (KEPALA / UMUM)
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

  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: {
      anggota: {
        where: { pegawaiId, deletedAt: null },
        select: { id: true },
      },
      proyek: {
        select: {
          rkKetua: {
            select: {
              tim: {
                select: {
                  anggota: {
                    where: { pegawaiId, isKetua: true, deletedAt: null },
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!rkAnggota) {
    return { allowed: false, reason: "RK Anggota not found" };
  }

  const isOwner = rkAnggota.anggota.length > 0;
  const isKetua = (rkAnggota.proyek?.rkKetua?.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}

/**
 * Evaluasi akses pembuatan RK Anggota baru.
 *
 * Logika cabang:
 * - Admin: proyek harus ada (else not_found); tidak perlu cek ketua.
 * - Non-admin, self-only (pegawaiIds.length===1 && pegawaiIds[0]===pegawaiId):
 *   proyek harus ada (else not_found); tidak perlu cek ketua.
 * - Non-admin, assign orang lain: proyek harus ada (else not_found) DAN
 *   pegawai harus Ketua Tim yang memiliki proyek tersebut (else forbidden).
 */
export async function evaluateRKAnggotaCreateAccess(
  prisma: PrismaClient,
  {
    pegawaiId,
    proyekId,
    pegawaiIds,
    isAdmin,
  }: {
    pegawaiId: string;
    proyekId: string;
    pegawaiIds: string[];
    isAdmin: boolean;
  },
): Promise<{ ok: true } | { ok: false; kind: 'not_found' | 'forbidden'; reason: string }> {
  if (isAdmin) {
    // Admin: hanya pastikan proyek ada
    const proyekExists = await prisma.proyek.findUnique({
      where: { id: proyekId },
      select: { id: true },
    });
    if (!proyekExists) return { ok: false, kind: 'not_found', reason: 'Proyek not found' };
    return { ok: true };
  }

  const isSelfOnly = pegawaiIds.length === 1 && pegawaiIds[0] === pegawaiId;

  if (isSelfOnly) {
    // Self-create: pastikan proyek ada
    const proyekExists = await prisma.proyek.findUnique({
      where: { id: proyekId },
      select: { id: true },
    });
    if (!proyekExists) return { ok: false, kind: 'not_found', reason: 'Proyek not found' };
    return { ok: true };
  }

  // Assign orang lain: harus Ketua Tim pemilik proyek
  const proyek = await prisma.proyek.findUnique({
    where: { id: proyekId },
    select: {
      rkKetua: {
        select: {
          tim: {
            select: {
              anggota: {
                where: { pegawaiId, isKetua: true, deletedAt: null },
              },
            },
          },
        },
      },
    },
  });

  if (!proyek) return { ok: false, kind: 'not_found', reason: 'Proyek not found' };

  const isKetua = (proyek.rkKetua?.tim?.anggota?.length ?? 0) > 0;
  if (!isKetua) {
    return {
      ok: false,
      kind: 'forbidden',
      reason: 'Forbidden: Hanya Ketua Tim yang dapat mendaftarkan anggota lain',
    };
  }

  return { ok: true };
}

/**
 * Daftar RK Anggota yang boleh dibaca aktor.
 * Ketua tim mendapat semua RK Anggota pada tim yang diketuai; anggota biasa
 * hanya mendapat RK Anggota yang menautkan dirinya di relasi M2M.
 */
export async function listAccessibleRKAnggotaIds(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<string[]> {
  const timMemberships = await prisma.anggotaTim.findMany({
    where: { pegawaiId, deletedAt: null },
    select: { timId: true, isKetua: true },
  });

  const timIds = timMemberships.map((membership) => membership.timId);
  const isKetuaAnyTim = timMemberships.some((membership) => membership.isKetua);

  if (timIds.length === 0) {
    return [];
  }

  if (isKetuaAnyTim) {
    const list = await prisma.rKAnggota.findMany({
      where: {
        proyek: { rkKetua: { timId: { in: timIds } } },
        deletedAt: null,
      },
      select: { id: true },
    });

    return list.map((rkAnggota) => rkAnggota.id);
  }

  const list = await prisma.rKAnggota.findMany({
    where: {
      anggota: { some: { pegawaiId, deletedAt: null } },
      deletedAt: null,
    },
    select: { id: true },
  });

  return list.map((rkAnggota) => rkAnggota.id);
}
