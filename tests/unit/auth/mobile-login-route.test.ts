import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';

const mocks = hoisted(() => ({
  authenticate: vi.fn(), sign: vi.fn(),
  limiter: { key: vi.fn(), isBlocked: vi.fn(), recordFailure: vi.fn(), clear: vi.fn() },
}));
vi.mock('@/core/use-cases/auth/AuthenticateCredentials', () => ({ authenticateCredentials: mocks.authenticate }));
vi.mock('@/infrastructure/auth/mobile-jwt', () => ({ signMobileToken: mocks.sign }));
vi.mock('@/infrastructure/auth/login-rate-limit', () => ({ loginRateLimiter: mocks.limiter }));

const GENERIC = 'Email atau password salah';
const login = (body: string, headers: Record<string, string> = {}) =>
  new Request('http://test/api/v1/auth/login', { method: 'POST', body, headers });
const credentials = JSON.stringify({ email: 'pegawai@test.local', password: 'x' });

describe('POST /api/v1/auth/login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.limiter.key.mockResolvedValue('k');
    mocks.limiter.isBlocked.mockResolvedValue(false);
    mocks.authenticate.mockResolvedValue({ id: 'u1' });
    mocks.sign.mockResolvedValue({ token: 't', expiresAt: '2026-12-01T00:00:00.000Z' });
  });
  afterEach(() => { delete process.env.TRUST_PROXY; });

  it('sukses mengembalikan token Bearer, no-store, dan membersihkan counter', async () => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    const res = await POST(login(credentials));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toMatchObject({ success: true, data: { token: 't', tokenType: 'Bearer', user: { id: 'u1' } } });
    expect(mocks.limiter.clear).toHaveBeenCalledWith('k');
    expect(mocks.limiter.key).toHaveBeenCalledWith('unknown', 'pegawai@test.local');
  });

  it.each(['-1', 'abc', '4096'])('content-length %s ditolak generik sebelum membaca body', async (length) => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    const res = await POST(login(credentials, { 'content-length': length }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe(GENERIC);
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it('body bukan JSON atau melebihi 2 KiB ditolak generik', async () => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    expect((await POST(login('bukan-json'))).status).toBe(401);
    expect((await POST(login(JSON.stringify({ email: 'a', password: 'x'.repeat(3000) })))).status).toBe(401);
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it('kredensial salah mencatat kegagalan; email non-string memakai kunci kosong', async () => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    mocks.authenticate.mockResolvedValueOnce(null);
    const res = await POST(login(JSON.stringify({ email: 42 })));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe(GENERIC);
    expect(mocks.limiter.key).toHaveBeenCalledWith('unknown', '');
    expect(mocks.limiter.recordFailure).toHaveBeenCalledWith('k');
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it('429 dengan Retry-After saat kunci diblokir', async () => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    mocks.limiter.isBlocked.mockResolvedValueOnce(true);
    const res = await POST(login(credentials));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('900');
    expect(mocks.authenticate).not.toHaveBeenCalled();
  });

  it('TRUST_PROXY=true memakai IP pertama x-forwarded-for, lalu x-real-ip', async () => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    process.env.TRUST_PROXY = 'true';
    await POST(login(credentials, { 'x-forwarded-for': ' 10.0.0.1 , 10.0.0.2' }));
    expect(mocks.limiter.key).toHaveBeenLastCalledWith('10.0.0.1', 'pegawai@test.local');
    await POST(login(credentials, { 'x-real-ip': '10.0.0.9' }));
    expect(mocks.limiter.key).toHaveBeenLastCalledWith('10.0.0.9', 'pegawai@test.local');
    await POST(login(credentials));
    expect(mocks.limiter.key).toHaveBeenLastCalledWith('unknown', 'pegawai@test.local');
  });
});
