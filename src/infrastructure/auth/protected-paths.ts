/** Modul: path halaman ber-sesi, dipisah dari middleware.ts agar bisa diuji tanpa memuat NextAuth. */

/** Halaman ber-sesi: semua segmen `app/(dashboard)` dan `app/(mobile)`. */
const SESSION_PAGE_PREFIXES = [
  '/bahan', '/capaian', '/dashboard', '/delegasi-tugas', '/iku', '/integrasi', '/kegiatan', '/kotak-masuk',
  '/laporan-bulanan', '/m', '/pegawai', '/proyek', '/rencana-kinerja', '/rk-anggota', '/rk-ketua', '/skp', '/task', '/tim',
];

/**
 * Halaman yang layout-nya mewajibkan sesi. Dipakai proxy hanya saat SSO aktif, supaya tujuan yang
 * diminta terbawa sebagai `next`; gerbang sebenarnya tetap di layout.
 */
export function isSessionPagePath(pathname: string): boolean {
  return SESSION_PAGE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
