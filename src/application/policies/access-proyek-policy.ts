/**
 * Modul: Policy: access-proyek-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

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

  // Traversal hierarki wajib memfilter soft delete (rkKetua → tim).
  const rkKetua = await prisma.rKKetua.findFirst({
    where: {
      id: rkKetuaId,
      deletedAt: null,
      tim: { deletedAt: null },
    },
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

  // Traversal hierarki wajib memfilter soft delete (proyek → rkKetua → tim).
  const proyek = await prisma.proyek.findFirst({
    where: {
      id: proyekId,
      deletedAt: null,
      rkKetua: { deletedAt: null, tim: { deletedAt: null } },
    },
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
