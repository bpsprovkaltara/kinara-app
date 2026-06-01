/**
 * Authorization Utility Functions
 *
 * Provides helper functions for checking authorization for RK Anggota
 * and Aktivitas resources.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { evaluateRKAnggotaAccessPolicy } from "@/application/policies/access-rk-anggota-policy";
import { evaluateAktivitasAccessPolicy } from "@/application/policies/access-aktivitas-policy";

/**
 * @deprecated Gunakan policy di `src/application/policies/*`.
 * File ini dipertahankan sementara untuk kompatibilitas endpoint legacy.
 */

export function getPegawaiIdFromSession(session: any): string | null {
  if (!session?.user?.pegawai?.id) {
    return null;
  }
  return session.user.pegawai.id;
}

/** Util: isKetuaTim. */
export async function isKetuaTim(
  prisma: PrismaClient,
  pegawaiId: string,
  timId: string,
): Promise<boolean> {
  const membership = await prisma.anggotaTim.findFirst({
    where: { timId, pegawaiId, isKetua: true, deletedAt: null },
  });
  return membership !== null;
}

/** Util: getTimIdFromRKAnggota. */
export async function getTimIdFromRKAnggota(
  prisma: PrismaClient,
  rkAnggotaId: string,
): Promise<string | null> {
  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: {
      proyek: {
        select: {
          rkKetua: { select: { timId: true } },
        },
      },
    },
  });
  return rkAnggota?.proyek?.rkKetua?.timId ?? null;
}

/** Util: getTimIdFromAktivitas. */
export async function getTimIdFromAktivitas(
  prisma: PrismaClient,
  aktivitasId: string,
): Promise<string | null> {
  const aktivitas = await prisma.aktivitas.findUnique({
    where: { id: aktivitasId },
    select: {
      rkAnggota: {
        select: {
          proyek: {
            select: {
              rkKetua: { select: { timId: true } },
            },
          },
        },
      },
    },
  });
  return aktivitas?.rkAnggota?.proyek?.rkKetua?.timId ?? null;
}

/** Util: canAccessRKAnggota. */
export async function canAccessRKAnggota(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<{ canAccess: boolean; isOwner: boolean; isKetua: boolean }> {
  const decision = await evaluateRKAnggotaAccessPolicy(prisma, pegawaiId, rkAnggotaId);
  return {
    canAccess: decision.allowed,
    isOwner: decision.context?.isOwner ?? false,
    isKetua: decision.context?.isKetua ?? false,
  };
}

/** Util: canAccessAktivitas. */
export async function canAccessAktivitas(
  prisma: PrismaClient,
  pegawaiId: string,
  aktivitasId: string,
): Promise<{ canAccess: boolean; isOwner: boolean; isKetua: boolean }> {
  const decision = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, aktivitasId);
  return {
    canAccess: decision.allowed,
    isOwner: decision.context?.isOwner ?? false,
    isKetua: decision.context?.isKetua ?? false,
  };
}

/**
 * Get all accessible RK Anggota IDs for a pegawai.
 * - Ketua Tim: semua RKA dari proyek di tim yg dia ketuai.
 * - Anggota biasa: RKA yg menyertakan pegawai sbg anggota M2M.
 */
export async function getAccessibleRKAnggotaIds(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<string[]> {
  const timMemberships = await prisma.anggotaTim.findMany({
    where: { pegawaiId, deletedAt: null },
    select: { timId: true, isKetua: true },
  });

  const timIds = timMemberships.map((m) => m.timId);
  const isKetuaAnyTim = timMemberships.some((m) => m.isKetua);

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
    return list.map((r) => r.id);
  }

  const list = await prisma.rKAnggota.findMany({
    where: {
      anggota: { some: { pegawaiId, deletedAt: null } },
      deletedAt: null,
    },
    select: { id: true },
  });
  return list.map((r) => r.id);
}
