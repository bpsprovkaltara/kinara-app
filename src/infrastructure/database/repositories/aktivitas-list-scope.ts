/**
 * Modul: Infrastructure: aktivitas-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Aktivitas. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { buildRKAnggotaScopeWhere } from './rk-anggota-list-scope';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface AktivitasListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Aktivitas
 * sesuai scope aktor:
 * - Admin (PPK/ADMIN_HR): tidak ada pembatasan.
 * - Selain admin: delegasi ke scope RK Anggota agar konsisten dengan domain rk-anggota.
 */
export function buildAktivitasScopeWhere(
  scope: AktivitasListScope,
): Prisma.AktivitasWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  return {
    rkAnggota: buildRKAnggotaScopeWhere(scope),
  };
}
