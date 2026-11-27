/**
 * Kontrak penamaan cookie session Auth.js v5 vs helper pembaca token (#44).
 *
 * Auth.js memilih prefix `__Secure-` berdasarkan protokol URL (`https:`), bukan
 * `NODE_ENV`. Test ini memastikan `isSecureAuthCookie` selalu selaras dengan
 * cookie yang ditulis Auth.js pada skenario produksi HTTPS, produksi HTTP
 * (container E2E), dan reverse proxy `x-forwarded-proto`.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { encode, getToken } from 'next-auth/jwt';
import { isSecureAuthCookie } from '@/infrastructure/auth/session-cookies';

const SECRET = 'test-auth-secret-minimum-32-characters-long';

describe('isSecureAuthCookie (#44)', () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    AUTH_URL: process.env.AUTH_URL,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
  };

  beforeEach(() => {
    delete process.env.AUTH_URL;
    delete process.env.NEXTAUTH_URL;
  });

  afterEach(() => {
    if (originalEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv.NODE_ENV;
    if (originalEnv.AUTH_URL === undefined) delete process.env.AUTH_URL;
    else process.env.AUTH_URL = originalEnv.AUTH_URL;
    if (originalEnv.NEXTAUTH_URL === undefined) delete process.env.NEXTAUTH_URL;
    else process.env.NEXTAUTH_URL = originalEnv.NEXTAUTH_URL;
  });

  it('produksi lewat HTTP (AUTH_URL=http://…) membaca cookie authjs.session-token yang ditulis Auth.js', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.AUTH_URL = 'http://localhost:3000';

    const secure = isSecureAuthCookie();
    expect(secure).toBe(false);

    // Auth.js menulis cookie tanpa prefix __Secure- untuk URL http://.
    const cookieName = 'authjs.session-token';
    const jwt = await encode({ token: { id: 'u1', sub: 'u1' }, secret: SECRET, salt: cookieName });
    const decoded = await getToken({
      req: { headers: new Headers({ cookie: `${cookieName}=${jwt}` }) },
      secret: SECRET,
      secureCookie: secure,
    });
    expect(decoded?.id).toBe('u1');
  });

  it('produksi lewat HTTPS (AUTH_URL=https://…) membaca cookie __Secure-authjs.session-token', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.AUTH_URL = 'https://kinara.bps.go.id';

    const secure = isSecureAuthCookie();
    expect(secure).toBe(true);

    const cookieName = '__Secure-authjs.session-token';
    const jwt = await encode({ token: { id: 'u2', sub: 'u2' }, secret: SECRET, salt: cookieName });
    const decoded = await getToken({
      req: { headers: new Headers({ cookie: `${cookieName}=${jwt}` }) },
      secret: SECRET,
      secureCookie: secure,
    });
    expect(decoded?.id).toBe('u2');
  });

  it('produksi tanpa AUTH_URL mengikuti x-forwarded-proto HTTPS dari reverse proxy', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const headers = new Headers({ 'x-forwarded-proto': 'https, http' });

    expect(isSecureAuthCookie(headers)).toBe(true);
    expect(isSecureAuthCookie({ nextUrl: new URL('http://127.0.0.1:3000/dashboard'), headers })).toBe(true);
  });

  it('produksi tanpa AUTH_URL pada request HTTP langsung (E2E container) tidak memakai __Secure-', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const headers = new Headers();

    expect(isSecureAuthCookie({ nextUrl: new URL('http://127.0.0.1:41234/dashboard'), headers })).toBe(false);
    expect(isSecureAuthCookie(headers)).toBe(false);
  });

  it('AUTH_URL kosong jatuh balik ke NEXTAUTH_URL HTTPS', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.AUTH_URL = '';
    process.env.NEXTAUTH_URL = 'https://kinara.bps.go.id';

    expect(isSecureAuthCookie()).toBe(true);
  });

  it('produksi tanpa AUTH_URL mengikuti protokol HTTPS pada nextUrl bila tanpa x-forwarded-proto', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const headers = new Headers();

    expect(isSecureAuthCookie({ nextUrl: new URL('https://kinara.bps.go.id/dashboard'), headers })).toBe(true);
  });
});
