/**
 * Modul: Policy: access-siklus-policy.ts
 * Tanggung jawab: Kebijakan otorisasi untuk domain SiklusPenugasan.
 *   - `assertKetuaOfSiklus`: periksa keberadaan siklus lalu validasi
 *     bahwa pegawai adalah ketua tim terkait.
 *   - `getAccessibleSiklusTimIds`: resolusi timId yang dapat diakses
 *     pegawai untuk keperluan scoping daftar siklus.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { isKetuaTim } from '@/application/policies/team-membership';

/**
 * Memastikan siklus ada dan pegawai adalah ketua tim terkait.
 * Melempar NotFoundError bila siklus tidak ditemukan, AuthorizationError bila bukan ketua.
 * Mengembalikan `{ timId }` yang dapat dipakai route untuk keperluan lain.
 */
export async function assertKetuaOfSiklus(
  prisma: PrismaClient,
  pegawaiId: string,
  siklusId: string,
): Promise<{ timId: string }> {
  // Traversal hierarki wajib memfilter soft delete (siklus → tim).
  const siklus = await prisma.siklusPenugasan.findFirst({
    where: { id: siklusId, deletedAt: null, tim: { deletedAt: null } },
    select: { timId: true },
  });

  if (!siklus) throw new NotFoundError('Siklus tidak ditemukan');

  const ketua = await isKetuaTim(prisma, pegawaiId, siklus.timId);
  if (!ketua) throw new AuthorizationError('Forbidden');

  return { timId: siklus.timId };
}

/**
 * Mengembalikan daftar timId yang dapat diakses pegawai berdasarkan keanggotaan tim.
 * Bila `requestedTimIds` diisi, hanya memeriksa tim yang diminta.
 * Bila kosong, mengembalikan seluruh tim tempat pegawai menjadi anggota.
 */
export async function getAccessibleSiklusTimIds(
  prisma: PrismaClient,
  pegawaiId: string,
  requestedTimIds: string[],
): Promise<string[]> {
  const memberships = await prisma.anggotaTim.findMany({
    where: {
      pegawaiId,
      deletedAt: null,
      ...(requestedTimIds.length > 0 ? { timId: { in: requestedTimIds } } : {}),
    },
    select: { timId: true },
  });

  return memberships.map((m) => m.timId);
}

/**
 * Daftar siklus DITUTUP aktif sejak cutoff (id + updatedAt).
 * Dipakai cron recovery auto-assess untuk menemukan kandidat proses ulang.
 */
export async function listRecentlyClosedSiklus(
  prisma: PrismaClient,
  cutoff: Date,
): Promise<Array<{ id: string; updatedAt: Date }>> {
  return prisma.siklusPenugasan.findMany({
    where: {
      status: 'DITUTUP',
      deletedAt: null,
      updatedAt: { gte: cutoff },
    },
    select: { id: true, updatedAt: true },
  });
}
