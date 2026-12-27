/**
 * Modul: Infrastructure: tim-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Tim. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface TimListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Tim
 * sesuai scope aktor (admin: semua; pegawai: anggota tim).
 */
export function buildTimScopeWhere(scope: TimListScope): Prisma.TimWhereInput {
  if (isAdminRole(scope.role)) return {};

  // Pegawai biasa: hanya tim yang ia ikuti sebagai anggota
  return { anggota: { some: { pegawaiId: scope.pegawaiId, deletedAt: null } } };
}
