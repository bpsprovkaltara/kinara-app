/**
 * Modul: Infrastructure: rk-anggota-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar RK Anggota. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { buildProyekScopeWhere } from './proyek-list-scope';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface RKAnggotaListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

const ADMIN_ROLES = new Set(['KEPALA', 'UMUM']);
const ATASAN_ROLE = 'ATASAN';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar RK Anggota
 * sesuai scope aktor:
 * - Admin (Kepala/Bagian Umum): tidak ada pembatasan.
 * - ATASAN: delegasi ke scope Proyek via `buildProyekScopeWhere` agar konsisten.
 * - Pegawai biasa: hanya RK Anggota yang mencantumkan dirinya sebagai anggota,
 *   atau yang dimiliki oleh tim di mana ia menjadi Ketua.
 */
export function buildRKAnggotaScopeWhere(
  scope: RKAnggotaListScope,
): Prisma.RKAnggotaWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  if (scope.role === ATASAN_ROLE) {
    // Reuse scope Proyek agar konsisten dengan domain proyek
    return { proyek: buildProyekScopeWhere(scope) };
  }

  const pegawaiId = scope.pegawaiId;

  return {
    OR: [
      // Anggota langsung (M2M)
      { anggota: { some: { pegawaiId, deletedAt: null } } },
      // Ketua tim pemilik proyek
      {
        proyek: {
          rkKetua: {
            tim: {
              anggota: {
                some: { pegawaiId, isKetua: true, deletedAt: null },
              },
            },
          },
        },
      },
    ],
  };
}
