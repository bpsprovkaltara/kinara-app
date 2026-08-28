/**
 * Modul: login mobile publik.
 * Menghasilkan Bearer HS256 30 hari; seluruh kegagalan akun memakai pesan generik.
 */

import { NextResponse } from 'next/server';
import { resolveAuthenticateCredentials } from '@/application/composition/auth';
import { signMobileToken } from '@/infrastructure/auth/mobile-jwt';
import { loginRateLimiter } from '@/infrastructure/auth/login-rate-limit';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

const authenticate = resolveAuthenticateCredentials();

const MAX_BODY_BYTES = 2_048;

function clientIp(request: Request): string {
  if (process.env.TRUST_PROXY === 'true') return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  return 'unknown';
}

function noStore(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extraHeaders } });
}

/** POST public exception tunggal untuk memperoleh token aplikasi native. */
export async function POST(request: Request) {
  // Seluruh respons terdefinisi (401 generik, 429 Retry-After, sukses token)
  // adalah kontrak mobile dan kontrak snapshot plan 009 — dipertahankan
  // manual di dalam wrapper; kegagalan tak terduga dipetakan 500 terstandar.
  return withErrorMapping(async () => {
    const declaredLength = request.headers.get('content-length');
    const contentLength = declaredLength === null ? null : Number(declaredLength);
    if (contentLength !== null && (!Number.isSafeInteger(contentLength) || contentLength < 0 || contentLength > MAX_BODY_BYTES)) return noStore({ success: false, error: 'Email atau password salah' }, 401);
    let body: unknown;
    try {
      const rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) throw new Error('body-too-large');
      body = JSON.parse(rawBody);
    } catch { return noStore({ success: false, error: 'Email atau password salah' }, 401); }
    const email = typeof (body as { email?: unknown })?.email === 'string' ? (body as { email: string }).email : '';
    const ip = clientIp(request);
    const emailKey = await loginRateLimiter.key(ip, email);
    // Bucket per-IP sekunder hanya bila IP client diketahui (TRUST_PROXY aktif).
    // IP 'unknown' TIDAK dibuat bucket global agar tidak menjadi vektor DoS yang
    // mengunci email pegawai arbitrer.
    const ipKey = ip !== 'unknown' ? await loginRateLimiter.ipKey(ip) : null;
    const blocked = await loginRateLimiter.isBlocked(emailKey) || (ipKey ? await loginRateLimiter.isBlockedIp(ipKey) : false);
    if (blocked) return noStore({ success: false, error: 'Terlalu banyak percobaan login' }, 429, { 'Retry-After': '900' });

    const user = await authenticate(body);
    if (!user) {
      await loginRateLimiter.recordFailure(emailKey);
      if (ipKey) await loginRateLimiter.recordFailure(ipKey);
      return noStore({ success: false, error: 'Email atau password salah' }, 401);
    }
    // Sukses hanya mereset bucket email; bucket IP bersifat akumulatif.
    await loginRateLimiter.clear(emailKey);
    const signed = await signMobileToken(user);
    return noStore({ success: true, data: { token: signed.token, tokenType: 'Bearer', expiresAt: signed.expiresAt, user } });
  });
}
