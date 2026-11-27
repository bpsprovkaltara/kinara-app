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

type RequestProtocolSource =
  | Headers
  | { nextUrl?: Pick<URL, "protocol">; headers?: Pick<Headers, "get"> };

/**
 * Tentukan apakah cookie session memakai prefix `__Secure-` dan flag `Secure`.
 *
 * Selaras dengan Auth.js v5 (`defaultCookies(url.protocol === "https:")`, #44):
 * - Jika `AUTH_URL` atau `NEXTAUTH_URL` terisi, ikuti protokolnya (`https://`)
 *   agar build produksi lewat HTTP (mis. E2E container di CI) tidak mencari
 *   cookie `__Secure-` saat Auth.js menulis `authjs.session-token`.
 * - Jika keduanya kosong, ikuti `x-forwarded-proto` lalu `nextUrl.protocol`
 *   dari request agar reverse proxy HTTPS tetap aman.
 *
 * @param source Request Next.js atau `Headers` untuk fallback protokol saat `AUTH_URL`/`NEXTAUTH_URL` kosong.
 */
export function isSecureAuthCookie(source?: RequestProtocolSource): boolean {
  const authUrl = process.env.AUTH_URL?.trim() || process.env.NEXTAUTH_URL?.trim();
  if (authUrl) {
    return authUrl.startsWith("https://");
  }
  if (!source) {
    return false;
  }
  const reqHeaders = source instanceof Headers ? source : source.headers;
  const forwardedProto = reqHeaders
    ?.get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  const protocol = "nextUrl" in source ? source.nextUrl?.protocol : undefined;
  return protocol === "https:";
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
