/**
 * Modul: Infrastructure: aktivitas-list-scope.ts
 * Tanggung jawab: Membangun klausa WHERE Prisma untuk pembatasan akses
 *   daftar Aktivitas. Logika ini diletakkan di infrastructure agar core
 *   bebas dari tipe Prisma.
 */

import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import type { StatusTautan } from '@/core/services/aktivitas-status-tautan';
import { buildRKAnggotaScopeWhere } from './rk-anggota-list-scope';
import { isAdminRole } from '@/shared/constants/role.constants';

/** Konteks scope domain (bebas tipe Prisma) yang dikirim dari route. */
export interface AktivitasListScope {
  pegawaiId: string;
  role: string;
  unitKerjaId: string | null;
}

/**
 * Baris belum tertaut yang boleh dilihat aktor non-admin (M2 §4.4): milik
 * sendiri, atau milik anggota Tim aktif tempat aktor menjadi ketua aktif.
 * Harus sejalan dengan `isKetuaOfPegawai` di policy.
 */
function buildUnlinkedVisibleWhere(pegawaiId: string): Prisma.AktivitasWhereInput {
  return {
    rkAnggotaId: null,
    OR: [
      { pegawaiId },
      {
        pegawai: {
          anggotaTim: {
            some: {
              deletedAt: null,
              tim: {
                deletedAt: null,
                anggota: { some: { pegawaiId, isKetua: true, deletedAt: null } },
              },
            },
          },
        },
      },
    ],
  };
}

/**
 * Membangun klausa WHERE Prisma untuk membatasi daftar Aktivitas
 * sesuai scope aktor:
 * - Admin (Kepala/Bagian Umum): tidak ada pembatasan.
 * - Selain admin: aktivitas tertaut lewat scope RK Anggota, ditambah aktivitas
 *   belum tertaut yang terlihat menurut aturan M2.
 */
export function buildAktivitasScopeWhere(
  scope: AktivitasListScope,
): Prisma.AktivitasWhereInput {
  if (isAdminRole(scope.role)) return {};

  return {
    OR: [
      { rkAnggota: { is: buildRKAnggotaScopeWhere(scope) } },
      buildUnlinkedVisibleWhere(scope.pegawaiId),
    ],
  };
}

/** Filter keadaan tautan (M2 §5.1); keadaan yang dipilih digabung dengan OR. */
export function buildStatusTautanWhere(
  statusTautan: readonly StatusTautan[],
): Prisma.AktivitasWhereInput {
  return {
    OR: statusTautan.map((status): Prisma.AktivitasWhereInput => {
      if (status === 'BELUM_TERTAUT') return { rkAnggotaId: null };
      if (status === 'PERLU_TAUTAN_ULANG') return { rkAnggota: { is: { deletedAt: { not: null } } } };
      return { rkAnggota: { is: { deletedAt: null } } };
    }),
  };
}
