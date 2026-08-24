/**
 * Proxy Next.js untuk gerbang autentikasi kasar sebelum request masuk ke route.
 */
export { authMiddleware as proxy } from './src/infrastructure/auth/middleware';

// Next.js membaca matcher secara statis sehingga konfigurasi tidak boleh dire-ekspor.
export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico).*)',
  ],
};
