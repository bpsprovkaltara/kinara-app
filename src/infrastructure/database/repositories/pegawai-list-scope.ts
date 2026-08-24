/**
 * Modul: Infrastructure: pegawai-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Pegawai. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import type { PegawaiListScope } from '@/core/repositories/IPegawaiRepository';

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);
const ATASAN_ROLE = 'ATASAN';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Pegawai
 * sesuai scope aktor (admin: semua; ATASAN: unit; pegawai: diri sendiri).
 */
export function buildPegawaiScopeWhere(
  scope: PegawaiListScope,
): Prisma.PegawaiWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  if (scope.role === ATASAN_ROLE) {
    return { unitKerjaId: scope.unitKerjaId ?? '__no_unit_kerja__' };
  }

  // Pegawai biasa: hanya data dirinya sendiri
  return { id: scope.pegawaiId };
}
