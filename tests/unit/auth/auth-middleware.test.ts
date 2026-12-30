/**
 * `src/proxy.ts` → authMiddleware: pengalihan halaman saat SSO aktif dan pembuangan cookie stale. `next/server` di-mock lokal
 * agar keputusan (next/redirect/json) dan penghapusan cookie dapat diamati.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'bun:test';

type Decision = { kind: 'next' | 'redirect' | 'json'; status?: number; location?: string; deleted: string[]; cookies: { set: (c: { name: string }) => void } };
function decision(kind: Decision['kind'], extra: Partial<Decision> = {}): Decision {
  const deleted: string[] = [];
  return { kind, deleted, cookies: { set: ({ name }) => deleted.push(name) }, ...extra };
}

vi.mock('next/server', () => ({
  NextResponse: {
    next: () => decision('next'),
    redirect: (url: URL) => decision('redirect', { location: url.pathname }),
    json: (_body: unknown, init?: { status?: number }) => decision('json', { status: init?.status }),
  },
}));
const getToken = vi.fn();
vi.mock('next-auth/jwt', () => ({ getToken }));

const { authMiddleware } = await import('@/infrastructure/auth/middleware');

function request(path: string, opts: { method?: string; cookies?: string[]; authorization?: string } = {}) {
  const url = `http://localhost${path}`;
  return {
    url,
    method: opts.method ?? 'GET',
    nextUrl: new URL(url),
    headers: new Headers(opts.authorization ? { authorization: opts.authorization } : {}),
    cookies: {
      getAll: () => (opts.cookies ?? []).map((name) => ({ name, value: 'v' })),
      has: (name: string) => (opts.cookies ?? []).includes(name),
    },
  } as never;
}
const run = (req: unknown) => authMiddleware(req as never) as unknown as Promise<Decision>;

describe('authMiddleware', () => {
  const originalSso = process.env.ACCOUNTS_SSO_ENABLED;
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = 'test-auth-secret-yang-cukup-panjang-32b';
    process.env.ACCOUNTS_SSO_ENABLED = 'true';
  });
  afterAll(() => {
    if (originalSso === undefined) delete process.env.ACCOUNTS_SSO_ENABLED;
    else process.env.ACCOUNTS_SSO_ENABLED = originalSso;
  });

  it('SSO mati: semua diteruskan tanpa membaca token', async () => {
    delete process.env.ACCOUNTS_SSO_ENABLED;
    for (const path of ['/login', '/dashboard', '/m']) {
      expect((await run(request(path, { cookies: ['authjs.session-token'] }))).kind).toBe('next');
    }
    expect(getToken).not.toHaveBeenCalled();
  });

  it('SSO aktif: Bearer dan server action tidak pernah dialihkan', async () => {
    expect((await run(request('/dashboard', { authorization: 'Bearer x' }))).kind).toBe('next');
    expect((await run(request('/dashboard', { method: 'POST' }))).kind).toBe('next');
  });

  it('SSO aktif tanpa sesi: halaman ber-sesi → /login, /login → pemeriksaan senyap, publik lolos', async () => {
    expect(await run(request('/dashboard/task'))).toMatchObject({ kind: 'redirect', location: '/login' });
    expect(await run(request('/login'))).toMatchObject({ kind: 'redirect', location: '/auth/sso/start' });
    expect((await run(request('/login?logged_out=1'))).kind).toBe('next');
    expect((await run(request('/kebijakan-privasi'))).kind).toBe('next');
  });

  it('SSO aktif dengan sesi SSO: halaman diteruskan', async () => {
    getToken.mockResolvedValue({ sub: 'u-1', authMethod: 'sso', ssoExpiresAt: Date.now() + 3_600_000 });
    expect((await run(request('/dashboard', { cookies: ['__Secure-authjs.session-token'] }))).kind).toBe('next');
  });

  it('cookie stale (token tak terbaca atau secret hilang) dihapus dari response', async () => {
    getToken.mockResolvedValue(null);
    const page = await run(request('/dashboard', { cookies: ['authjs.session-token', 'authjs.session-token.0', 'lain'] }));
    expect(page).toMatchObject({ kind: 'redirect', location: '/login' });
    expect(page.deleted).toEqual(['authjs.session-token', 'authjs.session-token.0']);

    delete process.env.AUTH_SECRET;
    delete process.env.NEXTAUTH_SECRET;
    const noSecret = await run(request('/kebijakan-privasi', { cookies: ['next-auth.session-token'] }));
    expect(noSecret).toMatchObject({ kind: 'next', deleted: ['next-auth.session-token'] });
  });
});

describe('isSessionPagePath', () => {
  it('mencakup setiap halaman ber-sesi di app, dan bukan halaman publik', async () => {
    const { readdirSync } = await import('node:fs');
    const { isSessionPagePath } = await import('@/infrastructure/auth/protected-paths');
    const segmen = ['(dashboard)', '(mobile)'].flatMap((grup) =>
      readdirSync(`src/app/${grup}`, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `/${e.name}`));

    expect(segmen.filter((path) => !isSessionPagePath(path))).toEqual([]);
    for (const path of ['/', '/login', '/kebijakan-privasi', '/auth/sso/start', '/auth/sso/complete', '/manifest.webmanifest']) {
      expect(isSessionPagePath(path)).toBe(false);
    }
  });
});
