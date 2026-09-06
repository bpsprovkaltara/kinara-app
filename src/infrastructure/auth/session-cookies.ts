/**
 * Modul: session-cookies
 * Tanggung jawab: Nama cookie Auth.js v5 dan helper hapus cookie di middleware.
 *
 * Auth.js dapat memecah JWT besar menjadi cookie bertingkat (authjs.session-token.0, …).
 * Helper `isAuthSessionCookieName` mencakup prefix tersebut.
 */

import type { NextRequest, NextResponse } from "next/server";

/** Nama dasar cookie session Auth.js v5 (+ legacy next-auth). */
const AUTH_SESSION_COOKIE_PREFIXES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
] as const;

/** Secret untuk enkripsi JWT; AUTH_SECRET dan NEXTAUTH_SECRET harus selaras. */
export function getAuthSecret(): string | undefined {
  return process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
}

/** True jika nama cookie adalah token session (termasuk varian chunked `.0`, `.1`, …). */
export function isAuthSessionCookieName(name: string): boolean {
  return AUTH_SESSION_COOKIE_PREFIXES.some(
    (prefix) => name === prefix || name.startsWith(`${prefix}.`),
  );
}

/**
 * Prefix `__Secure-` dipakai hanya pada HTTPS — selalar defaultCookies Auth.js
 * v5 (`useSecureCookies ?? url.protocol === "https:"`). JANGAN memakai
 * NODE_ENV: build production yang dijalankan di http (smoke lokal, staging
 * tanpa TLS) membuat getToken mencari `__Secure-authjs.session-token` yang
 * tidak pernah di-set, sehingga semua Server Component redirect ke /login.
 */
export function isSecureAuthCookie(): boolean {
  const authUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  return authUrl?.startsWith("https://") === true;
}

type CookieLike = { name: string };

/** Cek apakah request membawa minimal satu cookie session. */
export function hasAuthSessionCookie(
  cookies: CookieLike[] | Iterable<CookieLike>,
): boolean {
  return [...cookies].some((cookie) => isAuthSessionCookieName(cookie.name));
}

/**
 * Set header Set-Cookie delete untuk semua cookie session pada response middleware.
 * Dipanggil saat JWT tidak valid agar browser tidak mengirim ulang cookie rusak.
 */
export function clearAuthSessionCookiesOnResponse(
  response: NextResponse,
  request: NextRequest,
): NextResponse {
  for (const cookie of request.cookies.getAll()) {
    if (isAuthSessionCookieName(cookie.name)) {
      response.cookies.delete(cookie.name);
    }
  }
  return response;
}
