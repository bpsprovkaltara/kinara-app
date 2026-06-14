import type { PrismaClient } from "@/infrastructure/database/prisma/generated-client";

/**
 * Modul: Policy helper keanggotaan tim.
 * Tanggung jawab: Query kecil lintas resource yang dibutuhkan route untuk
 *   mengecek peran ketua tim dan menemukan tim induk sebuah resource.
 */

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
