/**
 * Modul: Policy: access-rk-anggota-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean; isAdmin: boolean };
};

/** Role yang memiliki akses penuh (bypass ownership check) */
const ADMIN_ROLES = ["PPK", "ADMIN_HR"];

export async function evaluateRKAnggotaAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<AccessDecision> {
  // Cek apakah user adalah admin (PPK / ADMIN_HR)
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = ADMIN_ROLES.includes(pegawai?.role ?? "");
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
