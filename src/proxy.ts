/**
 * Pengalihan halaman ke SSO Accounts. Harus sejajar dengan `src/app`, kalau tidak Next.js
 * mengabaikan berkas ini tanpa peringatan. API tidak lewat sini: setiap route memeriksa sesinya sendiri.
 */
export { authMiddleware as proxy } from './infrastructure/auth/middleware';

// Next.js membaca matcher secara statis sehingga konfigurasi tidak boleh dire-ekspor.
// Berkas pemasangan PWA (manifest, service worker, halaman offline, ikon) dilewatkan
// tanpa sesi karena ponsel mengambilnya sebelum atau tanpa login.
export const config = {
  matcher: [
    '/((?!api/|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/).*)',
  ],
};
