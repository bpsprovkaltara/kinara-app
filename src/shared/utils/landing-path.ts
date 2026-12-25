/**
 * Modul: landing-path
 * Tanggung jawab: menentukan halaman pertama setelah login menurut `Pegawai.role`.
 */

/** Halaman kerja harian pegawai dan ketua tim. */
export const AKTIVITAS_SAYA_PATH = '/task';
/** Ringkasan untuk peran pemantau (KEPALA, Atasan, Bagian Umum, Auditor). */
export const RINGKASAN_PATH = '/dashboard';

/**
 * Pegawai (termasuk ketua tim, yang berperan PEGAWAI) langsung ke Aktivitas Saya;
 * peran lain dan peran tak dikenal tetap ke Ringkasan.
 */
export function landingPathForRole(role: string | null | undefined): string {
  return role === 'PEGAWAI' ? AKTIVITAS_SAYA_PATH : RINGKASAN_PATH;
}
