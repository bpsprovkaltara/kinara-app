import { PrismaClient } from "@prisma/client";

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean };
};

export async function evaluateAktivitasAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  aktivitasId: string,
): Promise<AccessDecision> {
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
    context: { isOwner, isKetua },
  };
}
