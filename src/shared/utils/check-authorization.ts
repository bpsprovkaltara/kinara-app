/**
 * Authorization Utility Functions
 *
 * Provides helper functions for checking authorization for RK Anggota
 * and Task Item resources.
 */

import { PrismaClient } from "@prisma/client";

/**
 * Get pegawaiId from NextAuth session
 */
export function getPegawaiIdFromSession(session: any): string | null {
  if (!session?.user?.pegawai?.id) {
    return null;
  }
  return session.user.pegawai.id;
}

/**
 * Check if a pegawai is Ketua Tim for a specific team
 */
export async function isKetuaTim(
  prisma: PrismaClient,
  pegawaiId: string,
  timId: string,
): Promise<boolean> {
  const membership = await prisma.anggotaTim.findFirst({
    where: {
      timId,
      pegawaiId,
      isKetua: true,
      deletedAt: null,
    },
  });

  return membership !== null;
}

/**
 * Get timId from RK Anggota by traversing up the hierarchy
 */
export async function getTimIdFromRKAnggota(
  prisma: PrismaClient,
  rkAnggotaId: string,
): Promise<string | null> {
  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: {
      proyek: {
        select: {
          rkKetua: {
            select: {
              timId: true,
            },
          },
        },
      },
    },
  });

  return rkAnggota?.proyek?.rkKetua?.timId ?? null;
}

/**
 * Get timId from Task Item by traversing up the hierarchy
 */
export async function getTimIdFromTaskItem(
  prisma: PrismaClient,
  taskItemId: string,
): Promise<string | null> {
  const taskItem = await prisma.taskItem.findUnique({
    where: { id: taskItemId },
    select: {
      rkAnggota: {
        select: {
          proyek: {
            select: {
              rkKetua: {
                select: {
                  timId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return taskItem?.rkAnggota?.proyek?.rkKetua?.timId ?? null;
}

/**
 * Check if a pegawai can access a specific RK Anggota
 * Returns:
 * - canAccess: true if isOwner OR isKetua
 * - isOwner: true if pegawaiId matches RK Anggota's pegawaiId
 * - isKetua: true if pegawai is Ketua Tim of the team this RK Anggota belongs to
 */
export async function canAccessRKAnggota(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<{ canAccess: boolean; isOwner: boolean; isKetua: boolean }> {
  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: {
      pegawaiId: true,
      proyek: {
        select: {
          rkKetua: {
            select: {
              timId: true,
              tim: {
                select: {
                  anggota: {
                    where: {
                      pegawaiId,
                      isKetua: true,
                      deletedAt: null,
                    },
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
    return { canAccess: false, isOwner: false, isKetua: false };
  }

  const isOwner = rkAnggota.pegawaiId === pegawaiId;
  const isKetua = (rkAnggota.proyek?.rkKetua?.tim?.anggota?.length ?? 0) > 0;
  const canAccess = isOwner || isKetua;

  return { canAccess, isOwner, isKetua };
}

/**
 * Check if a pegawai can access a specific Task Item
 * Returns:
 * - canAccess: true if isOwner OR isKetua
 * - isOwner: true if pegawaiId matches Task Item's owner (via RK Anggota)
 * - isKetua: true if pegawai is Ketua Tim of the team this Task Item belongs to
 */
export async function canAccessTaskItem(
  prisma: PrismaClient,
  pegawaiId: string,
  taskItemId: string,
): Promise<{ canAccess: boolean; isOwner: boolean; isKetua: boolean }> {
  const taskItem = await prisma.taskItem.findUnique({
    where: { id: taskItemId },
    select: {
      rkAnggota: {
        select: {
          pegawaiId: true,
          proyek: {
            select: {
              rkKetua: {
                select: {
                  timId: true,
                  tim: {
                    select: {
                      anggota: {
                        where: {
                          pegawaiId,
                          isKetua: true,
                          deletedAt: null,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!taskItem) {
    return { canAccess: false, isOwner: false, isKetua: false };
  }

  const isOwner = taskItem.rkAnggota?.pegawaiId === pegawaiId;
  const isKetua =
    (taskItem.rkAnggota?.proyek?.rkKetua?.tim?.anggota?.length ?? 0) > 0;
  const canAccess = isOwner || isKetua;

  return { canAccess, isOwner, isKetua };
}

/**
 * Get all accessible RK Anggota IDs for a pegawai
 * Returns IDs of RK Anggota that the pegawai owns or can access as Ketua Tim
 */
export async function getAccessibleRKAnggotaIds(
  prisma: PrismaClient,
  pegawaiId: string,
): Promise<string[]> {
  // Get all tim memberships where user is member or ketua
  const timMemberships = await prisma.anggotaTim.findMany({
    where: {
      pegawaiId,
      deletedAt: null,
    },
    select: {
      timId: true,
      isKetua: true,
    },
  });

  const timIds = timMemberships.map((m) => m.timId);
  const isKetuaAnyTim = timMemberships.some((m) => m.isKetua);

  if (timIds.length === 0) {
    return [];
  }

  // If Ketua Tim, get all RK Anggota from team members
  if (isKetuaAnyTim) {
    const rkAnggotaList = await prisma.rKAnggota.findMany({
      where: {
        proyek: {
          rkKetua: {
            timId: {
              in: timIds,
            },
          },
        },
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    return rkAnggotaList.map((r: any) => r.id);
  }

  // If regular member, only get own RK Anggota
  const rkAnggotaList = await prisma.rKAnggota.findMany({
    where: {
      pegawaiId,
      deletedAt: null,
    },
    select: {
      id: true,
    },
  });

  return rkAnggotaList.map((r) => r.id);
}
