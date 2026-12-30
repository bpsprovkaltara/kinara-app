/**
 * Auth Middleware
 *
 * Protects routes and checks authentication.
 * Cron di /api/v1/cron/* dikecualikan dari session gate — auth-nya via x-cron-secret
 * di route handler (isValidCronSecret), bukan cookie NextAuth.
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { resolveAuthSession } from './bearer-auth';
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
import {
  isCronApiPath,
  isPublicMobileLogin,
  isSessionPagePath,
  isSessionProtectedPath,
  isSyncApiPath,
} from './protected-paths';

export { isCronApiPath, isSessionProtectedPath } from './protected-paths';

/**
 * Resolusi session untuk middleware tanpa memicu log JWTSessionError.
 * Cookie ada tapi tidak terdekripsi → anggap logout + tandai stale untuk dibersihkan.
 */
async function resolveMiddlewareSession(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  if (authorization) {
    return { session: await resolveAuthSession(authorization, async () => null), staleSession: false };
  }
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
    session: { user: { id: String(token.id ?? token.sub ?? '') }, expires: new Date(Number(token.exp ?? 0) * 1000).toISOString() },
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
  if (pathname !== '/login' || request.method !== 'GET') return null;
  const blocked = request.cookies.has(SSO_PROBE_COOKIE) || NO_SILENT_CHECK.some((name) => searchParams.has(name));
  if (blocked && !hasSession) return null;
  const url = new URL('/auth/sso/start?mode=silent', request.url);
  const next = searchParams.get('next');
  if (next) url.searchParams.set('next', next);
  if (blocked) url.searchParams.set('back', search);
  return url;
}

export async function authMiddleware(request: NextRequest) {
  // Let NextAuth handle its own routes without middleware session checks
  if (request.nextUrl.pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  if (isPublicMobileLogin(request.nextUrl.pathname, request.method)) {
    return NextResponse.next();
  }

  // Cron dan Sync API: lewati session gate; auth dicek di route handler
  if (isCronApiPath(request.nextUrl.pathname) || isSyncApiPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  let sessionResolution: Awaited<ReturnType<typeof resolveMiddlewareSession>>;
  try {
    sessionResolution = await resolveMiddlewareSession(request);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  const { session, staleSession } = sessionResolution;

  // Hanya peramban: Bearer mobile tidak pernah dialihkan ke SSO.
  const ssoBrowser = isAccountsSsoEnabled() && !request.headers.has('authorization');
  const { pathname, search } = request.nextUrl;
  const isProtectedRoute = isSessionProtectedPath(pathname) || (ssoBrowser && isSessionPagePath(pathname));

  // Pengguna yang sudah login dialihkan dari `/login` oleh layout halaman itu, bukan di sini:
  // token yang terbaca belum tentu masih layak, dan hanya database yang tahu.

  // Redirect unauthenticated users to login
  if (isProtectedRoute && !session) {
    if (pathname.startsWith('/api')) {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
      return response;
    }
    const login = new URL('/login', request.url);
    if (ssoBrowser) login.searchParams.set('next', pathname + search);
    const response = NextResponse.redirect(login);
    if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
    return response;
  }

  const start = ssoBrowser ? ssoStartUrl(request, !!session) : null;
  const response = start ? NextResponse.redirect(start) : NextResponse.next();
  if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
  return response;
}

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico).*)',
  ],
};
