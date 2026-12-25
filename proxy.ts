/**
 * Proxy Next.js untuk gerbang autentikasi kasar sebelum request masuk ke route.
 */
export { authMiddleware as proxy } from './src/infrastructure/auth/middleware';

// Next.js membaca matcher secara statis sehingga konfigurasi tidak boleh dire-ekspor.
// Berkas pemasangan PWA (manifest, service worker, halaman offline, ikon) dilewatkan
// tanpa sesi karena ponsel mengambilnya sebelum atau tanpa login.
export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/).*)',
  ],
};
