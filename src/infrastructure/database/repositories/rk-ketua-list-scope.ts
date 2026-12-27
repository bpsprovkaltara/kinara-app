/**
 * Modul: Infrastructure: rk-ketua-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar RK Ketua. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface RKKetuaListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar RK Ketua
 * sesuai scope aktor (admin: semua; pegawai: anggota tim terkait).
 */
export function buildRKKetuaScopeWhere(
  scope: RKKetuaListScope,
): Prisma.RKKetuaWhereInput {
  if (isAdminRole(scope.role)) return {};

  // Pegawai biasa: hanya RK Ketua di tim yang ia ikuti
  return {
    tim: {
      anggota: {
        some: { pegawaiId: scope.pegawaiId, deletedAt: null },
      },
    },
  };
}
