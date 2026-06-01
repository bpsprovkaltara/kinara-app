/**
 * Auth Middleware
 *
 * Protects routes and checks authentication.
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { auth } from './auth';
import {
  clearAuthSessionCookiesOnResponse,
  getAuthSecret,
  hasAuthSessionCookie,
  isSecureAuthCookie,
} from './session-cookies';

/**
 * Resolusi session untuk middleware tanpa memicu log JWTSessionError.
 * Cookie ada tapi tidak terdekripsi → anggap logout + tandai stale untuk dibersihkan.
 */
async function resolveMiddlewareSession(request: NextRequest) {
  const hasSessionCookie = hasAuthSessionCookie(request.cookies.getAll());

  if (!hasSessionCookie) {
    return { session: await auth(), staleSession: false };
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

  if (!token) {
    return { session: null, staleSession: true };
  }

  return { session: await auth(), staleSession: false };
}

export async function authMiddleware(request: NextRequest) {
  // Let NextAuth handle its own routes without middleware session checks
  if (request.nextUrl.pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  const { session, staleSession } = await resolveMiddlewareSession(request);

  const isAuthPage = request.nextUrl.pathname.startsWith('/login');
  const isProtectedRoute = request.nextUrl.pathname.startsWith('/dashboard') ||
                           request.nextUrl.pathname.startsWith('/api/v1');

  // Redirect authenticated users away from login page
  if (isAuthPage && session) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Redirect unauthenticated users to login
  if (isProtectedRoute && !session) {
    if (request.nextUrl.pathname.startsWith('/api')) {
      const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
      return response;
    }
    const response = NextResponse.redirect(new URL('/login', request.url));
    if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
    return response;
  }

  const response = NextResponse.next();
  if (staleSession) clearAuthSessionCookiesOnResponse(response, request);
  return response;
}

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico).*)',
  ],
};
