/**
 * Modul: Policy: access-proyek-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { buildProyekScopeWhere } from '@/infrastructure/database/repositories/proyek-list-scope';
import type { ProyekListScope } from '@/core/repositories/IProyekRepository';

/**
 * True bila proyek aktif `proyekId` berada dalam scope baca aktor — scope yang
 * sama dengan daftar dan detail proyek. Dipakai sub-resource proyek (mis. bahan
 * proyek/kegiatan) yang tidak memuat proyeknya sendiri; false dipetakan ke 404.
 */
export async function canReadProyek(
  prisma: PrismaClient,
  scope: ProyekListScope,
  proyekId: string,
): Promise<boolean> {
  const count = await prisma.proyek.count({
    where: { AND: [{ id: proyekId, deletedAt: null }, buildProyekScopeWhere(scope)] },
  });
  return count > 0;
}

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isKetua: boolean; isAdmin: boolean };
};

const ADMIN_ROLES = ["PPK", "ADMIN_HR"];

export async function evaluateProyekAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  rkKetuaId: string,
): Promise<AccessDecision> {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = ADMIN_ROLES.includes(pegawai?.role ?? "");
  if (isAdmin) {
    return {
      allowed: true,
      context: { isKetua: true, isAdmin: true },
    };
  }

  const rkKetua = await prisma.rKKetua.findUnique({
    where: { id: rkKetuaId },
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
  });

  if (!rkKetua) {
    return { allowed: false, reason: "RK Ketua not found" };
  }

  const isKetua = (rkKetua.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isKetua,
    reason: isKetua ? undefined : "Forbidden",
    context: { isKetua, isAdmin: false },
  };
}

export async function evaluateProyekEditAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  proyekId: string,
): Promise<AccessDecision> {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = ADMIN_ROLES.includes(pegawai?.role ?? "");
  if (isAdmin) {
    return {
      allowed: true,
      context: { isKetua: true, isAdmin: true },
    };
  }

  const proyek = await prisma.proyek.findUnique({
    where: { id: proyekId },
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
  });

  if (!proyek) {
    return { allowed: false, reason: "Proyek not found" };
  }

  const isKetua = (proyek.rkKetua?.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isKetua,
    reason: isKetua ? undefined : "Forbidden",
    context: { isKetua, isAdmin: false },
  };
}
