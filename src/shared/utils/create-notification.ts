/**
 * Modul: Util: create-notification.ts
 * Tanggung jawab: Helper bersama lintas layer.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

/** Util: createNotification. */
export async function createNotification(
  prisma: PrismaClient,
  params: { userId: string; title: string; message: string; link?: string },
) {
  return prisma.notification.create({
    data: {
      userId: params.userId,
      title: params.title,
      message: params.message,
      link: params.link,
    },
  });
}

/** Util: notifyPegawaiById. */
export async function notifyPegawaiById(
  prisma: PrismaClient,
  pegawaiId: string,
  params: { title: string; message: string; link?: string },
) {
  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    select: { userId: true },
  });
  if (!pegawai?.userId) return null;
  return createNotification(prisma, { userId: pegawai.userId, ...params });
}

/** Util: notifyTimKetua. */
export async function notifyTimKetua(
  prisma: PrismaClient,
  timId: string,
  params: { title: string; message: string; link?: string },
) {
  const ketua = await prisma.anggotaTim.findFirst({
    where: { timId, isKetua: true, deletedAt: null },
    select: { pegawai: { select: { userId: true } } },
  });
  if (!ketua?.pegawai?.userId) return null;
  return createNotification(prisma, { userId: ketua.pegawai.userId, ...params });
}
