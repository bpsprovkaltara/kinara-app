/**
 * Modul: Infrastructure: rk-anggota-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar RK Anggota. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface RKAnggotaListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar RK Anggota
 * sesuai scope aktor:
 * - Admin (Kepala/Bagian Umum): tidak ada pembatasan.
 * - Pegawai biasa: hanya RK Anggota yang mencantumkan dirinya sebagai anggota,
 *   atau yang dimiliki oleh tim di mana ia menjadi Ketua.
 */
export function buildRKAnggotaScopeWhere(
  scope: RKAnggotaListScope,
): Prisma.RKAnggotaWhereInput {
  if (isAdminRole(scope.role)) return {};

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
