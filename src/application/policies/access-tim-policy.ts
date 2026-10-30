/**
 * Modul: Policy: access-tim-policy.ts
 * Tanggung jawab: Kebijakan baca satu Tim beserta sub-resource-nya (anggota, bahan).
 *
 * Cakupan sengaja sama dengan daftar tim (`getScopedTimFilters`) agar detail tidak
 * membuka tim yang tidak muncul di daftar:
 * - PPK/ADMIN_HR: semua tim.
 * - ATASAN: tim di unit kerjanya sendiri.
 * - Siapa pun: tim tempat ia menjadi anggota aktif.
 * Role dibaca dari database (bukan session) seperti policy access-* lainnya.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

const ADMIN_ROLES = ['PPK', 'ADMIN_HR'];

/**
 * True bila pegawai boleh membaca tim `timId`. Tim yang tidak ada atau sudah
 * di-soft-delete selalu false; route memetakan false ke 404 agar keberadaan
 * tim di luar scope tidak bocor.
 */
export async function canReadTim(
  prisma: PrismaClient,
  pegawaiId: string,
  timId: string,
): Promise<boolean> {
  const [pegawai, tim] = await Promise.all([
    prisma.pegawai.findUnique({ where: { id: pegawaiId }, select: { role: true, unitKerjaId: true } }),
    prisma.tim.findFirst({ where: { id: timId, deletedAt: null }, select: { unitKerjaId: true } }),
  ]);
  if (!pegawai || !tim) return false;
  if (ADMIN_ROLES.includes(pegawai.role)) return true;
  if (pegawai.role === 'ATASAN' && tim.unitKerjaId === pegawai.unitKerjaId) return true;

  const membership = await prisma.anggotaTim.findFirst({
    where: { timId, pegawaiId, deletedAt: null },
    select: { id: true },
  });
  return membership !== null;
}

/**
 * True bila record AnggotaTim `anggotaId` (aktif) memang milik tim `timId`.
 * Dipakai route ubah/hapus anggota agar hak atas tim di URL tidak dipakai
 * untuk mengubah keanggotaan tim lain (IDOR).
 */
export async function isAnggotaOfTim(
  prisma: PrismaClient,
  anggotaId: string,
  timId: string,
): Promise<boolean> {
  const anggota = await prisma.anggotaTim.findFirst({
    where: { id: anggotaId, timId, deletedAt: null },
    select: { id: true },
  });
  return anggota !== null;
}
