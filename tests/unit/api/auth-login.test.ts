/**
 * Unit tests: POST /api/v1/auth/login
 * Fokus: boundary handler publik — cap body 2KiB, rate limit 429 + Retry-After,
 * dan pesan kegagalan generik (anti-enumeration). Seluruh dependency eksternal
 * (use case, rate limiter, JWT) di-mock agar test bebas DB/Redis.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/v1/auth/login/route';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
import { loginRateLimiter } from '@/infrastructure/auth/login-rate-limit';
import { signMobileToken } from '@/infrastructure/auth/mobile-jwt';

vi.mock('@/core/use-cases/auth/AuthenticateCredentials', () => ({
  authenticateCredentials: vi.fn(),
}));
vi.mock('@/infrastructure/auth/login-rate-limit', () => ({
  loginRateLimiter: {
    key: vi.fn(),
    ipKey: vi.fn(),
    isBlocked: vi.fn(),
    isBlockedIp: vi.fn(),
    recordFailure: vi.fn(),
    clear: vi.fn(),
  },
}));
vi.mock('@/infrastructure/auth/mobile-jwt', () => ({
  signMobileToken: vi.fn(),
}));

const identity = {
  id: 'user-1',
  email: 'pegawai@example.test',
  name: 'Pegawai',
  image: null,
  pegawai: {
    id: 'pegawai-1',
    nip: '123',
    namaLengkap: 'Pegawai',
    jabatan: 'Statistisi',
    role: 'PEGAWAI',
    unitKerja: { id: 'uk-1', code: '6500', name: 'BPS' },
  },
};

function loginRequest(body: string | Record<string, unknown>, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/v1/auth/login', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...headers },
  });
}

beforeEach(() => {
  // Reset riwayat panggilan dan kembalikan implementasi default agar antar-kasus tidak saling bocor.
  vi.clearAllMocks();
  vi.mocked(authenticateCredentials).mockResolvedValue(null);
  vi.mocked(loginRateLimiter.key).mockResolvedValue('rate-key');
  vi.mocked(loginRateLimiter.ipKey).mockResolvedValue('ip-key');
  vi.mocked(loginRateLimiter.isBlocked).mockResolvedValue(false);
  vi.mocked(loginRateLimiter.isBlockedIp).mockResolvedValue(false);
  vi.mocked(loginRateLimiter.recordFailure).mockResolvedValue(undefined);
  vi.mocked(loginRateLimiter.clear).mockResolvedValue(undefined);
  vi.mocked(signMobileToken).mockResolvedValue({ token: 'signed-token', expiresAt: '2026-09-27T00:00:00.000Z' });
});

afterEach(() => {
  delete process.env.TRUST_PROXY;
});

describe('POST /api/v1/auth/login', () => {
  it('menolak dengan 429 + Retry-After 900 saat diblokir rate limit, tanpa menyentuh use case', async () => {
    vi.mocked(loginRateLimiter.isBlocked).mockResolvedValue(true);

    const res = await POST(loginRequest({ email: 'pegawai@example.test', password: 'Password123!' }));
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('900');
    expect(body).toMatchObject({ success: false, error: 'Terlalu banyak percobaan login' });
    expect(authenticateCredentials).not.toHaveBeenCalled();
  });

  it('mengembalikan 401 pesan generik dan merekam kegagalan saat kredensial salah', async () => {
    vi.mocked(authenticateCredentials).mockResolvedValue(null);

    const res = await POST(loginRequest({ email: 'pegawai@example.test', password: 'salah' }));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toMatchObject({ success: false, error: 'Email atau password salah' });
    expect(loginRateLimiter.recordFailure).toHaveBeenCalledTimes(1);
    expect(loginRateLimiter.recordFailure).toHaveBeenCalledWith('rate-key');
  });

  it('mengembalikan token Bearer dan mereset rate limit saat sukses', async () => {
    vi.mocked(authenticateCredentials).mockResolvedValue(identity);

    const res = await POST(loginRequest({ email: 'pegawai@example.test', password: 'Password123!' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.token).toBe('signed-token');
    expect(body.data.tokenType).toBe('Bearer');
    expect(loginRateLimiter.clear).toHaveBeenCalledWith('rate-key');
    expect(loginRateLimiter.recordFailure).not.toHaveBeenCalled();
  });

  it('mengembalikan 401 generik (bukan 500) untuk body bukan JSON', async () => {
    const res = await POST(loginRequest('bukan-json{{{'));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toMatchObject({ success: false, error: 'Email atau password salah' });
    expect(authenticateCredentials).not.toHaveBeenCalled();
    expect(loginRateLimiter.recordFailure).not.toHaveBeenCalled();
  });

  it('mengembalikan 401 generik saat content-length melebihi 2048 byte', async () => {
    const res = await POST(loginRequest({ email: 'a@example.test', password: 'x' }, { 'content-length': '3000' }));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(body).toMatchObject({ success: false, error: 'Email atau password salah' });
    expect(authenticateCredentials).not.toHaveBeenCalled();
  });

  describe('rate limit per-IP (TRUST_PROXY=true)', () => {
    it('kegagalan merekam pada bucket email DAN bucket IP', async () => {
      process.env.TRUST_PROXY = 'true';
      vi.mocked(loginRateLimiter.key).mockResolvedValue('email-key');
      vi.mocked(authenticateCredentials).mockResolvedValue(null);

      const res = await POST(loginRequest({ email: 'x@example.test', password: 'salah' }, { 'x-forwarded-for': '203.0.113.9' }));
      const body = await res.json();

      expect(res.status).toBe(401);
      expect(body).toMatchObject({ success: false, error: 'Email atau password salah' });
      expect(loginRateLimiter.ipKey).toHaveBeenCalledWith('203.0.113.9');
      expect(loginRateLimiter.recordFailure).toHaveBeenCalledWith('email-key');
      expect(loginRateLimiter.recordFailure).toHaveBeenCalledWith('ip-key');
      expect(loginRateLimiter.recordFailure).toHaveBeenCalledTimes(2);
    });

    it('memblokir 429 bila bucket IP diblokir meski bucket email belum', async () => {
      process.env.TRUST_PROXY = 'true';
      vi.mocked(loginRateLimiter.key).mockResolvedValue('email-key');
      vi.mocked(loginRateLimiter.ipKey).mockResolvedValue('ip-key');
      vi.mocked(loginRateLimiter.isBlockedIp).mockResolvedValue(true);

      const res = await POST(loginRequest({ email: 'x@example.test', password: 'x' }, { 'x-forwarded-for': '203.0.113.9' }));

      expect(res.status).toBe(429);
      expect(res.headers.get('retry-after')).toBe('900');
      expect(authenticateCredentials).not.toHaveBeenCalled();
    });

    it('sukses membersihkan bucket email tetapi tidak bucket IP', async () => {
      process.env.TRUST_PROXY = 'true';
      vi.mocked(loginRateLimiter.key).mockResolvedValue('email-key');
      vi.mocked(loginRateLimiter.ipKey).mockResolvedValue('ip-key');
      vi.mocked(authenticateCredentials).mockResolvedValue(identity);

      await POST(loginRequest({ email: 'x@example.test', password: 'Password123!' }, { 'x-forwarded-for': '203.0.113.9' }));

      expect(loginRateLimiter.clear).toHaveBeenCalledWith('email-key');
      expect(loginRateLimiter.clear).not.toHaveBeenCalledWith('ip-key');
      expect(loginRateLimiter.recordFailure).not.toHaveBeenCalled();
    });

    it('tanpa TRUST_PROXY hanya bucket email — tidak ada bucket IP global unknown', async () => {
      // TRUST_PROXY unset → clientIp 'unknown' → ipKey tidak dipanggil, agar
      // attacker anonim tidak bisa mengunci email pegawai arbitrer lewat
      // bucket global 'unknown'.
      vi.mocked(loginRateLimiter.key).mockResolvedValue('email-key');
      vi.mocked(authenticateCredentials).mockResolvedValue(null);

      const res = await POST(loginRequest({ email: 'x@example.test', password: 'salah' }));

      expect(res.status).toBe(401);
      expect(loginRateLimiter.ipKey).not.toHaveBeenCalled();
      expect(loginRateLimiter.recordFailure).toHaveBeenCalledTimes(1);
      expect(loginRateLimiter.recordFailure).toHaveBeenCalledWith('email-key');
    });
  });
});
