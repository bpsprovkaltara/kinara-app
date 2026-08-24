/**
 * Modul: Infrastructure: proyek-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Proyek. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface ProyekListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

const ADMIN_ROLES = new Set(['PPK', 'ADMIN_HR']);
const ATASAN_ROLE = 'ATASAN';

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Proyek
 * sesuai scope aktor (admin: semua; ATASAN: unit; pegawai: terlibat langsung).
 */
export function buildProyekScopeWhere(
  scope: ProyekListScope,
): Prisma.ProyekWhereInput {
  if (ADMIN_ROLES.has(scope.role)) return {};

  if (scope.role === ATASAN_ROLE) {
    const unitKerjaId = scope.unitKerjaId ?? '__no_unit_kerja__';
    return {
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
    };
  }

  // Pegawai biasa: hanya proyek yang ia terlibat sebagai PIC, anggota RK, atau anggota tim ketua
  const pegawaiId = scope.pegawaiId;
  return {
    OR: [
      { pics: { some: { pegawaiId } } },
      { rkAnggota: { some: { anggota: { some: { pegawaiId, deletedAt: null } } } } },
      { rkKetua: { tim: { anggota: { some: { pegawaiId, deletedAt: null } } } } },
    ],
  };
}
