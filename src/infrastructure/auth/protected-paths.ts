/**
 * Modul: Auth path predicates untuk middleware
 * Tanggung jawab: Tentukan path yang butuh session vs cron secret-only.
 * Dipisah dari middleware.ts agar bisa di-unit-test tanpa memuat NextAuth.
 */

/**
 * Path cron: jangan dihalangi session middleware.
 * Handler tetap fail-closed lewat header x-cron-secret.
 */
export function isCronApiPath(pathname: string): boolean {
  return pathname === '/api/v1/cron' || pathname.startsWith('/api/v1/cron/');
}

/** Path Sync API: auth kunci API di handler, bukan session cookie. */
export function isSyncApiPath(pathname: string): boolean {
  return pathname === '/api/v1/sync' || pathname.startsWith('/api/v1/sync/');
}

/** Hanya endpoint login mobile POST yang boleh melewati session gate. */
export function isPublicMobileLogin(pathname: string, method: string): boolean {
  return pathname === '/api/v1/auth/login' && method === 'POST';
}

/**
 * Route yang butuh session user (bukan cron secret).
 */
export function isSessionProtectedPath(pathname: string): boolean {
  if (isCronApiPath(pathname) || isSyncApiPath(pathname)) return false;
  return pathname.startsWith('/dashboard') || pathname.startsWith('/api/v1');
}

/** Halaman ber-sesi: semua segmen `app/(dashboard)` dan `app/(mobile)`. */
const SESSION_PAGE_PREFIXES = [
  '/bahan', '/capaian', '/dashboard', '/delegasi-tugas', '/iku', '/integrasi', '/kegiatan', '/kotak-masuk',
  '/laporan-bulanan', '/m', '/pegawai', '/proyek', '/rencana-kinerja', '/rk-anggota', '/rk-ketua', '/task', '/tim',
];

/**
 * Halaman yang layout-nya mewajibkan sesi. Dipakai proxy hanya saat SSO aktif, supaya tujuan yang
 * diminta terbawa sebagai `next`; gerbang sebenarnya tetap di layout.
 */
export function isSessionPagePath(pathname: string): boolean {
  return SESSION_PAGE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
