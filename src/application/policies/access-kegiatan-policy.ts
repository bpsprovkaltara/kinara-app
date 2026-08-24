/**
 * Modul: Policy: access-kegiatan-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isMember: boolean; isAdmin: boolean };
};

const ADMIN_ROLES = ["PPK", "ADMIN_HR"];

export async function evaluateKegiatanAccessPolicy(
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
      context: { isMember: true, isAdmin: true },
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
                where: { pegawaiId, deletedAt: null },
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

  const isMember = (proyek.rkKetua?.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isMember,
    reason: isMember ? undefined : "Forbidden",
    context: { isMember, isAdmin: false },
  };
}

/**
 * Ambil proyekId dari kegiatan aktif (deletedAt null).
 * Mengembalikan null bila kegiatan tidak ada.
 * Dipakai route bahan untuk cek 404 + resolve proyekId sebelum policy.
 */
export async function getKegiatanProyekId(
  prisma: PrismaClient,
  kegiatanId: string,
): Promise<string | null> {
  const kegiatan = await prisma.kegiatan.findFirst({
    where: { id: kegiatanId, deletedAt: null },
    select: { proyekId: true },
  });
  return kegiatan?.proyekId ?? null;
}

export async function evaluateKegiatanEditAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  kegiatanId: string,
): Promise<AccessDecision> {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { role: true },
  });

  const isAdmin = ADMIN_ROLES.includes(pegawai?.role ?? "");
  if (isAdmin) {
    return {
      allowed: true,
      context: { isMember: true, isAdmin: true },
    };
  }

  const kegiatan = await prisma.kegiatan.findUnique({
    where: { id: kegiatanId },
    select: {
      proyek: {
        select: {
          rkKetua: {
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
      },
    },
  });

  if (!kegiatan) {
    return { allowed: false, reason: "Kegiatan not found" };
  }

  const isMember = (kegiatan.proyek?.rkKetua?.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isMember,
    reason: isMember ? undefined : "Forbidden",
    context: { isMember, isAdmin: false },
  };
}
