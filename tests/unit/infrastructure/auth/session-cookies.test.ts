/**
 * Nama cookie yang dibaca middleware harus sama dengan `defaultCookies()` Auth.js (#44).
 *
 * Penulis (`init.js`) memakai `defaultCookies(useSecureCookies ?? url.protocol === "https:")`.
 * Bila `AUTH_URL`/`NEXTAUTH_URL` terisi, origin request diganti origin URL itu, jadi
 * protokolnya bukan `NODE_ENV` dan bukan `x-forwarded-proto`.
 * Di `main`, `NODE_ENV=production` membuat pembaca mencari `__Secure-` sementara
 * `defaultCookies` untuk `http://` menulis `authjs.session-token`.
 */
import { afterEach, describe, expect, it, vi } from 'bun:test';
import { encode, getToken } from 'next-auth/jwt';
import { defaultCookies } from '../../../../node_modules/@auth/core/lib/utils/cookie.js';
import { clearAuthSessionCookiesOnResponse, isSecureAuthCookie } from '@/infrastructure/auth/session-cookies';
import { NextResponse } from '../../../../node_modules/next/dist/server/web/spec-extension/response';
import { authConfig } from '@/infrastructure/auth/auth.config';

const SECRET = 'test-auth-secret-minimum-32-characters-long';

/**
 * Keputusan secure Auth.js dari URL aplikasi saja.
 * URL kosong tidak dianggap HTTPS: header proxy tidak ikut menentukan nama cookie.
 */
function authJsUseSecureCookies(): boolean {
  const authUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || '';
  if (!authUrl) return false;
  return new URL(authUrl).protocol === 'https:';
}

/** Nama yang diminta `getToken({ secureCookie: isSecureAuthCookie() })`. */
function cookieNameReadByMiddleware(): string {
  return defaultCookies(isSecureAuthCookie()).sessionToken.name;
}

async function expectReaderMatchesWriter(userId: string) {
  const writtenName = defaultCookies(authJsUseSecureCookies()).sessionToken.name;
  expect(cookieNameReadByMiddleware()).toBe(writtenName);

  const jwt = await encode({
    token: { id: userId, sub: userId },
    secret: SECRET,
    salt: writtenName,
  });
  const decoded = await getToken({
    req: { headers: new Headers({ cookie: `${writtenName}=${jwt}` }) },
    secret: SECRET,
    secureCookie: isSecureAuthCookie(),
  });
  expect(decoded?.id).toBe(userId);
}

describe('session cookie vs defaultCookies Auth.js (#44)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('produksi dengan AUTH_URL http membaca nama yang sama dengan defaultCookies', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_URL', 'http://localhost:3000');
    vi.stubEnv('NEXTAUTH_URL', '');
    await expectReaderMatchesWriter('u-http');
  });

  it('AUTH_URL https memakai cookie __Secure- dari defaultCookies', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_URL', 'https://kinara.example.test');
    vi.stubEnv('NEXTAUTH_URL', '');
    await expectReaderMatchesWriter('u-https');
    expect(cookieNameReadByMiddleware()).toBe('__Secure-authjs.session-token');
  });

  it('AUTH_URL kosong mengikuti NEXTAUTH_URL https', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_URL', '');
    vi.stubEnv('NEXTAUTH_URL', 'https://kinara.example.test');
    await expectReaderMatchesWriter('u-nextauth');
  });

  it('tanpa AUTH_URL tidak memakai __Secure- walau x-forwarded-proto https', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_URL', '');
    vi.stubEnv('NEXTAUTH_URL', '');
    expect(isSecureAuthCookie()).toBe(false);
    expect(cookieNameReadByMiddleware()).toBe(defaultCookies(false).sessionToken.name);
  });

  it('authConfig.useSecureCookies memakai keputusan yang sama dengan pembaca', () => {
    expect(authConfig.useSecureCookies).toBe(isSecureAuthCookie());
  });
});

describe('penghapusan cookie sesi', () => {
  afterEach(() => vi.unstubAllEnvs());

  function hapus(...nama: string[]): string[] {
    const response = new NextResponse();
    const request = { cookies: { getAll: () => nama.map((name) => ({ name, value: 'v' })) } };
    clearAuthSessionCookiesOnResponse(response as never, request as never);
    return response.headers.getSetCookie();
  }

  it('menyertakan Secure untuk __Secure-, tanpa itu peramban mengabaikan penghapusannya', () => {
    vi.stubEnv('AUTH_URL', '');
    vi.stubEnv('NEXTAUTH_URL', '');
    const [aman, biasa, ...lain] = hapus('__Secure-authjs.session-token.0', 'authjs.session-token', 'lain');

    expect(aman).toStartWith('__Secure-authjs.session-token.0=;');
    for (const atribut of ['Path=/', 'Max-Age=0', 'HttpOnly', 'SameSite=lax', 'Secure']) {
      expect(aman.split('; ')).toContain(atribut);
    }
    expect(biasa.split('; ')).not.toContain('Secure');
    expect(lain).toEqual([]);
  });

  it('juga menyertakan Secure saat aplikasi beralamat https', () => {
    vi.stubEnv('AUTH_URL', 'https://kinara.example.test');

    expect(hapus('authjs.session-token')[0].split('; ')).toContain('Secure');
  });
});
