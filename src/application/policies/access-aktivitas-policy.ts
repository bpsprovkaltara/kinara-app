import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean; isAdmin: boolean };
};

/** Role yang memiliki akses penuh (bypass ownership check) */
const ADMIN_ROLES = ["PPK", "ADMIN_HR"];

export async function evaluateAktivitasAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  aktivitasId: string,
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

  const aktivitas = await prisma.aktivitas.findUnique({
    where: { id: aktivitasId },
    select: {
      kegiatanRKAnggota: {
        select: {
          rkAnggota: {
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
          },
        },
      },
    },
  });

  if (!aktivitas) {
    return { allowed: false, reason: "Aktivitas not found" };
  }

  const rkAnggota = aktivitas.kegiatanRKAnggota?.rkAnggota;
  const isOwner = (rkAnggota?.anggota?.length ?? 0) > 0;
  const isKetua = (rkAnggota?.proyek?.rkKetua?.tim?.anggota?.length ?? 0) > 0;

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}

export async function evaluateCreateAktivitasAccess(
  prisma: PrismaClient,
  pegawaiId: string,
  kegiatanRKAnggotaId: string,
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

  const join = await prisma.kegiatanRKAnggota.findUnique({
    where: { id: kegiatanRKAnggotaId },
    select: {
      rkAnggota: {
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
      },
    },
  });

  if (!join) {
    return { allowed: false, reason: "KegiatanRKAnggota not found" };
  }

  const rkAnggota = join.rkAnggota;
  const isOwner = (rkAnggota?.anggota?.length ?? 0) > 0;
  const isKetua = (rkAnggota?.proyek?.rkKetua?.tim?.anggota?.length ?? 0) > 0;

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua, isAdmin: false },
  };
}
