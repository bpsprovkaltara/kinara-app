/**
 * Modul: Policy: access-aktivitas-policy.ts
 * Tanggung jawab: Kebijakan otorisasi lintas hierarki resource.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean; isAdmin: boolean };
};

const ADMIN_ROLES = ["PPK", "ADMIN_HR"];

const rkAnggotaAccessSelect = {
  anggota: {
    where: { deletedAt: null },
    select: { pegawaiId: true },
  },
  proyek: {
    select: {
      // rkKetua bisa null jika proyek belum terhubung — select tanpa NonNullable
      rkKetua: {
        select: {
          tim: {
            select: {
              anggota: {
                where: { deletedAt: null },
                select: { pegawaiId: true, isKetua: true },
              },
            },
          },
        },
      },
    },
  },
};

function evaluateRkAnggotaAccess(
  rkAnggota: {
    anggota: { pegawaiId: string }[];
    proyek: {
      rkKetua: {
        tim: { anggota: { pegawaiId: string; isKetua: boolean }[] };
      } | null;
    } | null;
  } | null | undefined,
  pegawaiId: string,
): { isOwner: boolean; isKetua: boolean } {
  if (!rkAnggota) return { isOwner: false, isKetua: false };
  const isOwner = rkAnggota.anggota.some((a) => a.pegawaiId === pegawaiId);
  // Traversal null-safe: proyek atau rkKetua bisa null jika data tidak lengkap
  const timAnggota = rkAnggota.proyek?.rkKetua?.tim?.anggota ?? [];
  const isKetua = timAnggota.some(
    (a) => a.pegawaiId === pegawaiId && a.isKetua,
  );
  return { isOwner, isKetua };
}

export async function evaluateAktivitasAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  aktivitasId: string,
): Promise<AccessDecision> {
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

  const aktivitas = await prisma.aktivitas.findUnique({
    where: { id: aktivitasId },
    select: {
      rkAnggota: { select: rkAnggotaAccessSelect },
    },
  });

  if (!aktivitas) {
    return { allowed: false, reason: "Aktivitas not found" };
  }

  const { isOwner, isKetua } = evaluateRkAnggotaAccess(aktivitas.rkAnggota, pegawaiId);

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}

export async function evaluateCreateAktivitasAccess(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<AccessDecision> {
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
    select: rkAnggotaAccessSelect,
  });

  if (!rkAnggota) {
    return { allowed: false, reason: "RK Anggota not found" };
  }

  const { isOwner, isKetua } = evaluateRkAnggotaAccess(rkAnggota, pegawaiId);

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}
