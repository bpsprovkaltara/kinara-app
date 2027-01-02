/**
 * Modul: Core service: aktivitas-status-tautan.ts
 * Tanggung jawab: Sumber tunggal keadaan tautan Aktivitas ke RK Anggota (M2).
 *   Keadaan diturunkan (bukan kolom) dari `rkAnggotaId` dan `rkAnggota.deletedAt`,
 *   dipakai entity, use case, policy, DTO, dan filter list agar konsisten.
 */

import { ValidationError } from '@/core/errors/domain-error';

/** `TERTAUT_RK_SKP`: catatan tertaut ke RK di SKP pemiliknya, bukan ke RK tim (spec #223). */
export const STATUS_TAUTAN = ['TERTAUT', 'BELUM_TERTAUT', 'PERLU_TAUTAN_ULANG', 'TERTAUT_RK_SKP'] as const;
export type StatusTautan = (typeof STATUS_TAUTAN)[number];

/**
 * Default list: klien lama (termasuk build mobile) mengasumsikan `rkAnggota`
 * non-null, sehingga baris belum tertaut hanya dikembalikan bila diminta eksplisit.
 */
export const DEFAULT_LIST_STATUS_TAUTAN: readonly StatusTautan[] = ['TERTAUT', 'PERLU_TAUTAN_ULANG'];

export const PESAN_BELUM_TERTAUT = 'Aktivitas belum tertaut ke RK';
export const PESAN_TERTAUT_RK_SKP =
  'Aktivitas ini tertaut ke RK di SKP pemiliknya, bukan ke RK tim';
export const PESAN_PERLU_TAUTAN_ULANG = 'RK diarsipkan — tautkan ulang aktivitas';

/** Menghitung keadaan tautan; `rkAnggotaDeletedAt` boleh Date atau string hasil JSON. */
export function resolveStatusTautan(input: {
  rkAnggotaId: string | null | undefined;
  rkAnggotaDeletedAt: Date | string | null | undefined;
  /** Ada tautan aktif ke RK SKP; hanya mungkin bila `rkAnggotaId` kosong. */
  tertautRkSkp: boolean;
}): StatusTautan {
  if (!input.rkAnggotaId) return input.tertautRkSkp ? 'TERTAUT_RK_SKP' : 'BELUM_TERTAUT';
  if (input.rkAnggotaDeletedAt) return 'PERLU_TAUTAN_ULANG';
  return 'TERTAUT';
}

/**
 * Guard operasi yang menuntut RK aktif (M2 §4.3): review, penilaian, usulan,
 * auto-assess, serta mengisi Kegiatan/siklus. Bila lolos, `rkAnggotaId`
 * dikembalikan sudah tersempit ke string.
 */
export function requireRkAktif(aktivitas: {
  rkAnggotaId: string | null;
  statusTautan: StatusTautan;
}): { error: null; rkAnggotaId: string } | { error: ValidationError; rkAnggotaId: null } {
  if (aktivitas.statusTautan === 'TERTAUT' && aktivitas.rkAnggotaId) {
    return { error: null, rkAnggotaId: aktivitas.rkAnggotaId };
  }
  const message =
    aktivitas.statusTautan === 'PERLU_TAUTAN_ULANG'
      ? PESAN_PERLU_TAUTAN_ULANG
      : aktivitas.statusTautan === 'TERTAUT_RK_SKP'
        ? PESAN_TERTAUT_RK_SKP
        : PESAN_BELUM_TERTAUT;
  return { error: new ValidationError(message), rkAnggotaId: null };
}
