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

/** Hanya endpoint login mobile POST yang boleh melewati session gate. */
export function isPublicMobileLogin(pathname: string, method: string): boolean {
  return pathname === '/api/v1/auth/login' && method === 'POST';
}

/**
 * Route yang butuh session user (bukan cron secret).
 */
export function isSessionProtectedPath(pathname: string): boolean {
  if (isCronApiPath(pathname)) return false;
  return pathname.startsWith('/dashboard') || pathname.startsWith('/api/v1');
}
