/**
 * Modul: Infrastructure: rk-ketua-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar RK Ketua. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface RKKetuaListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);
const ATASAN_ROLE = 'ATASAN';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar RK Ketua
 * sesuai scope aktor (admin: semua; ATASAN: unit; pegawai: anggota tim terkait).
 */
export function buildRKKetuaScopeWhere(
  scope: RKKetuaListScope,
): Prisma.RKKetuaWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  if (scope.role === ATASAN_ROLE) {
    const unitKerjaId = scope.unitKerjaId ?? '__no_unit_kerja__';
    return {
      tim: { unitKerjaId },
    };
  }

  // Pegawai biasa: hanya RK Ketua di tim yang ia ikuti
  return {
    tim: {
      anggota: {
        some: { pegawaiId: scope.pegawaiId, deletedAt: null },
      },
    },
  };
}
