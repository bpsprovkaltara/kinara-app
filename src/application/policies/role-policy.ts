/**
 * Modul: Policy: role-policy.ts
 * Tanggung jawab: Fungsi role-check berbasis session yang reusable lintas route.
 *
 * Semua fungsi murni (tanpa database) — hanya membaca data session.
 * Parameter menerima shape minimal session agar kompatibel dengan Session next-auth
 * maupun context integrations yang belum menggunakan Session penuh.
 */

import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { hasKepalaRights, isAdminRole, isSuperAdminRole } from '@/shared/constants/role.constants';

/** Shape minimal session yang dibutuhkan oleh policy ini. */
type SessionWithRole = {
  user?: { pegawai?: { role?: string } | null } | null;
} | null | undefined;

/** Super Admin memegang semua hak Kepala dan Bagian Umum, di semua satker (ADR 0013). */
export function isSuperAdmin(session: SessionWithRole): boolean {
  return isSuperAdminRole(session?.user?.pegawai?.role);
}

/**
 * Akun dan role Super Admin hanya boleh dikelola Super Admin. Tanpa ini Kepala
 * atau Bagian Umum bisa mengambil alih akunnya lewat reset password atau ubah email.
 * @param roles role pegawai sasaran sekarang dan/atau role baru yang diminta
 */
export function assertCanManageRoles(session: SessionWithRole, ...roles: Array<string | undefined>): void {
  if (roles.some(isSuperAdminRole) && !isSuperAdmin(session)) {
    throw new AuthorizationError('Hanya Super Admin yang dapat mengelola akun Super Admin');
  }
}

/** AUDITOR dapat membaca data yang diizinkan, tanpa mengubahnya. */
export function isAuditor(session: SessionWithRole): boolean {
  return session?.user?.pegawai?.role === 'AUDITOR';
}

/**
 * Memeriksa apakah aktor memegang hak KEPALA (Kepala atau Super Admin).
 * Digunakan di route IKU — hanya KEPALA yang boleh membuat/mengubah/menghapus IKU.
 */
export function isKepala(session: SessionWithRole): boolean {
  return hasKepalaRights(session?.user?.pegawai?.role);
}

/**
 * Memeriksa apakah aktor adalah Kepala, Bagian Umum, atau Super Admin.
 * Digunakan di route Pegawai, integrations kipapp, dan tim untuk operasi write.
 */
export function isKepalaOrUmum(session: SessionWithRole): boolean {
  return isAdminRole(session?.user?.pegawai?.role);
}

/**
 * Memeriksa apakah aktor boleh melihat daftar/detail IKU.
 * KEPALA dan UMUM dapat membaca IKU. Ketua tim aktif juga boleh, dicek terpisah
 * lewat `isKetuaOfAnyActiveTim` karena status ketua berasal dari keanggotaan tim.
 */
export function canAccessIKU(session: SessionWithRole): boolean {
  return isAdminRole(session?.user?.pegawai?.role);
}

/**
 * Memeriksa apakah aktor boleh melihat daftar/detail Pegawai.
 * KEPALA dan UMUM dapat membaca data pegawai.
 */
export function canAccessPegawai(session: SessionWithRole): boolean {
  return isAdminRole(session?.user?.pegawai?.role);
}

/** Shape minimal session untuk getScopedTimFilters. */
type SessionForTimScope = {
  user?: {
    pegawai?: {
      role?: string | null;
      id?: string | null;
      unitKerja?: { id?: string | null } | null;
    } | null;
  } | null;
} | null | undefined;

/**
 * Mengembalikan filter query Tim berdasarkan peran aktor.
 * - Kepala/Bagian Umum/Super Admin: tidak ada filter (melihat semua tim).
 * - Lainnya: filter berdasarkan pegawai yang menjadi anggota tim.
 */
export function getScopedTimFilters(session: SessionForTimScope): Record<string, string> {
  if (isAdminRole(session?.user?.pegawai?.role)) return {};
  const pegawaiId = session?.user?.pegawai?.id;
  return { anggotaPegawaiId: (typeof pegawaiId === 'string' && pegawaiId.length > 0 ? pegawaiId : null) ?? '__no_pegawai__' };
}
