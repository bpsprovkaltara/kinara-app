/**
 * Modul: Infrastructure: kegiatan-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Kegiatan. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface KegiatanListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);
const ATASAN_ROLE = 'ATASAN';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Kegiatan
 * sesuai scope aktor (admin: semua; ATASAN: unit; anggota: milik sendiri).
 */
export function buildKegiatanScopeWhere(
  scope: KegiatanListScope,
): Prisma.KegiatanWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  if (scope.role === ATASAN_ROLE) {
    const unitKerjaId = scope.unitKerjaId ?? '__no_unit_kerja__';
    return {
      proyek: {
        OR: [
          { pics: { some: { pegawai: { unitKerjaId } } } },
          {
            rkKetua: {
              tim: {
                anggota: {
                  some: { pegawai: { unitKerjaId }, deletedAt: null },
                },
              },
            },
          },
        ],
      },
    };
  }

  // Pegawai biasa: hanya kegiatan di proyek yang ia terlibat
  const pegawaiId = scope.pegawaiId;
  return {
    proyek: {
      OR: [
        { pics: { some: { pegawaiId } } },
        { rkAnggota: { some: { anggota: { some: { pegawaiId, deletedAt: null } } } } },
        { rkKetua: { tim: { anggota: { some: { pegawaiId, deletedAt: null } } } } },
      ],
    },
  };
}
