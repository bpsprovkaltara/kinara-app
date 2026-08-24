/**
 * Modul: Infrastructure: tim-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Tim. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface TimListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);
const ATASAN_ROLE = 'ATASAN';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Tim
 * sesuai scope aktor (admin: semua; ATASAN: unit; pegawai: anggota tim).
 */
export function buildTimScopeWhere(scope: TimListScope): Prisma.TimWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  if (scope.role === ATASAN_ROLE) {
    return { unitKerjaId: scope.unitKerjaId ?? '__no_unit_kerja__' };
  }

  // Pegawai biasa: hanya tim yang ia ikuti sebagai anggota
  return { anggota: { some: { pegawaiId: scope.pegawaiId, deletedAt: null } } };
}
