/**
 * Modul: Infrastructure: kegiatan-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Kegiatan. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface KegiatanListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Kegiatan
 * sesuai scope aktor (admin: semua; anggota: milik sendiri).
 */
export function buildKegiatanScopeWhere(
  scope: KegiatanListScope,
): Prisma.KegiatanWhereInput {
  if (isAdminRole(scope.role)) return {};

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
