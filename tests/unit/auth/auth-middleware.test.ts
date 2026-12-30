/**
 * Gate kasar `proxy.ts` → authMiddleware: path publik, bearer, cookie session
 * (valid/stale), redirect halaman, dan 401 API. `next/server` di-mock lokal
 * agar keputusan (next/redirect/json) dan penghapusan cookie dapat diamati.
 */
import { beforeEach, describe, expect, it, vi } from 'bun:test';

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
const resolveAuthSession = vi.fn();
vi.mock('@/infrastructure/auth/bearer-auth', () => ({ resolveAuthSession }));

const { authMiddleware } = await import('@/infrastructure/auth/middleware');

function request(path: string, opts: { method?: string; cookies?: string[]; authorization?: string } = {}) {
  const url = `http://localhost${path}`;
  return {
    url,
    method: opts.method ?? 'GET',
    nextUrl: new URL(url),
    headers: new Headers(opts.authorization ? { authorization: opts.authorization } : {}),
    cookies: { getAll: () => (opts.cookies ?? []).map((name) => ({ name, value: 'v' })) },
  } as never;
}
const run = (req: unknown) => authMiddleware(req as never) as unknown as Promise<Decision>;

describe('authMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = 'test-auth-secret-yang-cukup-panjang-32b';
  });

  it('meloloskan /api/auth, login mobile POST, dan cron tanpa memeriksa session', async () => {
    expect((await run(request('/api/auth/session'))).kind).toBe('next');
    expect((await run(request('/api/v1/auth/login', { method: 'POST' }))).kind).toBe('next');
    expect((await run(request('/api/v1/cron/penugasan/auto-assess', { method: 'POST' }))).kind).toBe('next');
    expect((await run(request('/api/v1/sync/tim/keanggotaan/snapshot', { authorization: 'Bearer knr_x' }))).kind).toBe('next');
    expect(getToken).not.toHaveBeenCalled();
  });

  it('tanpa session: API → 401, halaman dashboard → redirect /login, halaman publik lolos', async () => {
    expect(await run(request('/api/v1/aktivitas'))).toMatchObject({ kind: 'json', status: 401 });
    expect(await run(request('/dashboard/task'))).toMatchObject({ kind: 'redirect', location: '/login' });
    expect((await run(request('/login'))).kind).toBe('next');
    expect((await run(request('/kebijakan-privasi'))).kind).toBe('next');
    // GET ke endpoint login mobile tetap dilindungi
    expect(await run(request('/api/v1/auth/login'))).toMatchObject({ kind: 'json', status: 401 });
  });

  it('bearer menang atas cookie; bearer invalid tidak jatuh ke cookie', async () => {
    resolveAuthSession.mockResolvedValueOnce({ user: { id: 'u-1' } });
    expect((await run(request('/api/v1/aktivitas', { authorization: 'Bearer ok', cookies: ['authjs.session-token'] }))).kind).toBe('next');

    resolveAuthSession.mockResolvedValueOnce(null);
    const invalid = await run(request('/api/v1/aktivitas', { authorization: 'Bearer buruk', cookies: ['authjs.session-token'] }));
    expect(invalid).toMatchObject({ kind: 'json', status: 401 });
    expect(getToken).not.toHaveBeenCalled();

    resolveAuthSession.mockRejectedValueOnce(new Error('jwt rusak'));
    expect(await run(request('/api/v1/aktivitas', { authorization: 'Bearer x' }))).toMatchObject({ kind: 'json', status: 401 });
  });

  it('cookie valid: akses diteruskan, juga ke /login yang memeriksa kelayakan sendiri', async () => {
    getToken.mockResolvedValue({ sub: 'u-1', exp: Math.floor(Date.now() / 1000) + 3600 });
    expect((await run(request('/dashboard', { cookies: ['__Secure-authjs.session-token'] }))).kind).toBe('next');
    expect((await run(request('/login', { cookies: ['authjs.session-token'] }))).kind).toBe('next');
  });

  it('cookie stale (token tak terbaca atau secret hilang) dihapus dari response', async () => {
    getToken.mockResolvedValue(null);
    const api = await run(request('/api/v1/tim', { cookies: ['authjs.session-token', 'authjs.session-token.0', 'lain'] }));
    expect(api).toMatchObject({ kind: 'json', status: 401 });
    expect(api.deleted).toEqual(['authjs.session-token', 'authjs.session-token.0']);

    const page = await run(request('/dashboard', { cookies: ['next-auth.session-token'] }));
    expect(page).toMatchObject({ kind: 'redirect', location: '/login' });
    expect(page.deleted).toEqual(['next-auth.session-token']);

    const publicPage = await run(request('/login', { cookies: ['authjs.session-token'] }));
    expect(publicPage.kind).toBe('next');
    expect(publicPage.deleted).toEqual(['authjs.session-token']);

    delete process.env.AUTH_SECRET;
    delete process.env.NEXTAUTH_SECRET;
    const noSecret = await run(request('/api/v1/tim', { cookies: ['authjs.session-token'] }));
    expect(noSecret).toMatchObject({ kind: 'json', status: 401 });
    expect(noSecret.deleted).toEqual(['authjs.session-token']);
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
