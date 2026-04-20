import { PrismaClient } from "@prisma/client";

export type AccessDecision = {
  allowed: boolean;
  reason?: string;
  context?: { isOwner: boolean; isKetua: boolean };
};

export async function evaluateRKAnggotaAccessPolicy(
  prisma: PrismaClient,
  pegawaiId: string,
  rkAnggotaId: string,
): Promise<AccessDecision> {
  const rkAnggota = await prisma.rKAnggota.findUnique({
    where: { id: rkAnggotaId },
    select: {
      pegawaiId: true,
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

  const isOwner = rkAnggota.pegawaiId === pegawaiId;
  const isKetua = (rkAnggota.proyek?.rkKetua?.tim?.anggota.length ?? 0) > 0;

  return {
    allowed: isOwner || isKetua,
    reason: isOwner || isKetua ? undefined : "Forbidden",
    context: { isOwner, isKetua },
  };
}
