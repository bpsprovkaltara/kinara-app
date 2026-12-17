/**
 * Nama cookie yang dibaca middleware harus sama dengan `defaultCookies()` Auth.js (#44).
 *
 * Penulis (`init.js`) memakai `defaultCookies(useSecureCookies ?? url.protocol === "https:")`.
 * Bila `AUTH_URL`/`NEXTAUTH_URL` terisi, origin request diganti origin URL itu, jadi
 * protokolnya bukan `NODE_ENV` dan bukan `x-forwarded-proto`.
 * Di `main`, `NODE_ENV=production` membuat pembaca mencari `__Secure-` sementara
 * `defaultCookies` untuk `http://` menulis `authjs.session-token`.
 */
import { afterEach, describe, expect, it } from 'bun:test';
import { stubEnv, unstubAllEnvs } from '../../../utils/bun-compat';
import { encode, getToken } from 'next-auth/jwt';
import { defaultCookies } from '../../../../node_modules/@auth/core/lib/utils/cookie.js';
import { isSecureAuthCookie } from '@/infrastructure/auth/session-cookies';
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
  afterEach(() => unstubAllEnvs());

  it('produksi dengan AUTH_URL http membaca nama yang sama dengan defaultCookies', async () => {
    stubEnv('NODE_ENV', 'production');
    stubEnv('AUTH_URL', 'http://localhost:3000');
    stubEnv('NEXTAUTH_URL', '');
    await expectReaderMatchesWriter('u-http');
  });

  it('AUTH_URL https memakai cookie __Secure- dari defaultCookies', async () => {
    stubEnv('NODE_ENV', 'production');
    stubEnv('AUTH_URL', 'https://kinara.example.test');
    stubEnv('NEXTAUTH_URL', '');
    await expectReaderMatchesWriter('u-https');
    expect(cookieNameReadByMiddleware()).toBe('__Secure-authjs.session-token');
  });

  it('AUTH_URL kosong mengikuti NEXTAUTH_URL https', async () => {
    stubEnv('NODE_ENV', 'production');
    stubEnv('AUTH_URL', '');
    stubEnv('NEXTAUTH_URL', 'https://kinara.example.test');
    await expectReaderMatchesWriter('u-nextauth');
  });

  it('tanpa AUTH_URL tidak memakai __Secure- walau x-forwarded-proto https', () => {
    stubEnv('NODE_ENV', 'production');
    stubEnv('AUTH_URL', '');
    stubEnv('NEXTAUTH_URL', '');
    expect(isSecureAuthCookie()).toBe(false);
    expect(cookieNameReadByMiddleware()).toBe(defaultCookies(false).sessionToken.name);
  });

  it('authConfig.useSecureCookies memakai keputusan yang sama dengan pembaca', () => {
    expect(authConfig.useSecureCookies).toBe(isSecureAuthCookie());
  });
});
