/**
 * Pengalihan halaman saat SSO Accounts aktif; saat mati tidak melakukan apa pun. Bukan otorisasi:
 * layout, halaman, dan route API memeriksa sesinya sendiri.
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import {
  clearAuthSessionCookiesOnResponse,
  getAuthSecret,
  hasAuthSessionCookie,
  isSecureAuthCookie,
} from './session-cookies';
import {
  isAccountsSsoEnabled,
  isWebSessionRejected,
  SSO_PROBE_COOKIE,
} from '@/shared/config/accounts-sso';
import { isSessionPagePath } from './protected-paths';

/**
 * Resolusi session untuk middleware tanpa memicu log JWTSessionError.
 * Cookie ada tapi tidak terdekripsi → anggap logout + tandai stale untuk dibersihkan.
 */
async function resolveMiddlewareSession(request: NextRequest) {
  const hasSessionCookie = hasAuthSessionCookie(request.cookies.getAll());

  if (!hasSessionCookie) {
    return { session: null, staleSession: false };
  }

  const secret = getAuthSecret();
  if (!secret) {
    return { session: null, staleSession: true };
  }

  const token = await getToken({
    req: request,
    secret,
    secureCookie: isSecureAuthCookie(),
  });

  if (!token || isWebSessionRejected(token)) {
    return { session: null, staleSession: true };
  }

  return {
    session: token,
    staleSession: false,
  };
}

// Tanda di alamat /login bahwa pemeriksaan sesi Accounts tidak boleh berjalan otomatis.
const NO_SILENT_CHECK = ['logged_out', 'local', 'sso_error', 'error'];

/**
 * Alamat `/auth/sso/start` untuk kunjungan GET ke `/login`, atau `null` bila tidak perlu. Berjalan juga
 * saat ada sesi: hanya database yang tahu apakah masih sah, dan hanya route handler yang bisa menghapus
 * cookie-nya. Termasuk permintaan router Next.js, yang mengulang sebagai navigasi dokumen setelah 204.
 */
function ssoStartUrl(request: NextRequest, hasSession: boolean): URL | null {
  const { pathname, search, searchParams } = request.nextUrl;
  if (pathname !== '/login') return null;
  const blocked = request.cookies.has(SSO_PROBE_COOKIE) || NO_SILENT_CHECK.some((name) => searchParams.has(name));
  if (blocked && !hasSession) return null;
  const url = new URL('/auth/sso/start?mode=silent', request.url);
  const next = searchParams.get('next');
  if (next) url.searchParams.set('next', next);
  if (blocked) url.searchParams.set('back', search);
  return url;
}

export async function authMiddleware(request: NextRequest) {
  // Bearer mobile tidak pernah dialihkan ke SSO.
  if (!isAccountsSsoEnabled() || request.method !== 'GET' || request.headers.has('authorization')) {
    return NextResponse.next();
  }
  const { session, staleSession } = await resolveMiddlewareSession(request);
  const { pathname, search } = request.nextUrl;

  // Pengguna yang sudah login dialihkan dari `/login` oleh layout halaman itu, bukan di sini:
  // token yang terbaca belum tentu masih layak, dan hanya database yang tahu.
  let target = ssoStartUrl(request, !!session);
  if (!session && isSessionPagePath(pathname)) {
    target = new URL('/login', request.url);
    target.searchParams.set('next', pathname + search);
  }
  const response = target ? NextResponse.redirect(target) : NextResponse.next();
  if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
  return response;
}
