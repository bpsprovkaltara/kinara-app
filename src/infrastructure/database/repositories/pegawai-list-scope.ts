/**
 * Modul: Infrastructure: pegawai-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Pegawai. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import type { PegawaiListScope } from '@/core/repositories/IPegawaiRepository';
import { isAdminRole } from '@/shared/constants/role.constants';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Pegawai
 * sesuai scope aktor (admin: semua; pegawai: diri sendiri).
 */
export function buildPegawaiScopeWhere(
  scope: PegawaiListScope,
): Prisma.PegawaiWhereInput {
  if (isAdminRole(scope.role)) return {};

  // Pegawai biasa (termasuk ketua tim): hanya data dirinya sendiri
  return { id: scope.pegawaiId };
}
