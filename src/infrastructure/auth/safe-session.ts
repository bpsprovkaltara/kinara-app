/**
 * Modul: safe-session
 * Tanggung jawab: Resolusi session server-side tanpa error JWT di konsol.
 *
 * Cookie session yang tidak bisa didekripsi (mis. AUTH_SECRET berubah) tidak
 * memanggil auth() — getToken() gagal diam-diam, return null, dan middleware
 * membersihkan cookie pada response HTTP.
 *
 * Catatan: Jangan hapus cookie di Server Component (RootLayout); Next.js
 * hanya mengizinkan mutasi cookie di Server Action / Route Handler / middleware.
 */

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getToken } from "next-auth/jwt";
import type { Session } from "next-auth";
import { auth } from "./auth";
import {
  getAuthSecret,
  hasAuthSessionCookie,
  isSecureAuthCookie,
} from "./session-cookies";

/**
 * Mengembalikan session pengguna atau `null` jika tidak login / cookie invalid.
 *
 * Alur:
 * 1. Tanpa cookie session → panggil `auth()` (cepat, tanpa dekripsi gagal).
 * 2. Ada cookie tapi `getToken` gagal → `null` (cookie dibersihkan middleware).
 * 3. Token valid → `auth()` untuk bentuk session lengkap + callbacks.
 *
 * Dibungkus `cache()` React: root layout, layout dashboard, dan halaman memanggil
 * fungsi ini pada request yang sama; tanpa memo, setiap panggilan menjalankan
 * ulang callback session (3 query SQL).
 */
export const getSafeSession = cache(resolveSafeSession);

async function resolveSafeSession(): Promise<Session | null> {
  const cookieList = (await cookies()).getAll();

  if (!hasAuthSessionCookie(cookieList)) {
    return (await auth()) as Session | null;
  }

  const secret = getAuthSecret();
  if (!secret) {
    return null;
  }

  const token = await getToken({
    req: { headers: await headers() },
    secret,
    secureCookie: isSecureAuthCookie(),
  });

  if (!token) {
    return null;
  }

  return (await auth()) as Session | null;
}
