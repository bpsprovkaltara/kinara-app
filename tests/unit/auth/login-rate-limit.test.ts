import { beforeEach, describe, expect, it, vi } from 'bun:test';

const redis = { get: vi.fn(), eval: vi.fn(), del: vi.fn() };
const getRedisClient = vi.fn();
vi.mock('@/infrastructure/cache/redis', () => ({ getRedisClient }));

const { LoginRateLimiter } = await import('@/infrastructure/auth/login-rate-limit');

describe('LoginRateLimiter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = 'test-auth-secret-yang-cukup-panjang-32b';
  });

  it('key ber-HMAC, stabil, dan tidak membocorkan email/IP; peka terhadap secret', async () => {
    const limiter = new LoginRateLimiter();
    const a = await limiter.key('10.0.0.1', ' Pegawai@BPS.go.id ');
    expect(a).toBe(await limiter.key('10.0.0.1', 'pegawai@bps.go.id'));
    expect(a).toMatch(/^auth:mobile:[0-9a-f]{64}$/);
    expect(a).not.toContain('pegawai');
    expect(a).not.toBe(await limiter.key('10.0.0.2', 'pegawai@bps.go.id'));

    delete process.env.AUTH_SECRET;
    await expect(limiter.key('10.0.0.1', 'x@y.z')).rejects.toThrow('AUTH_SECRET belum dikonfigurasi');
  });

  it('tanpa Redis: memblokir setelah 5 kegagalan lokal dan dibuka oleh clear()', async () => {
    getRedisClient.mockReturnValue(null);
    const limiter = new LoginRateLimiter();
    const key = await limiter.key('10.0.0.3', 'lokal@example.com');

    for (let i = 0; i < 4; i++) await limiter.recordFailure(key);
    expect(await limiter.isBlocked(key)).toBe(false);
    await limiter.recordFailure(key);
    expect(await limiter.isBlocked(key)).toBe(true);

    await limiter.clear(key);
    expect(await limiter.isBlocked(key)).toBe(false);
  });

  it('dengan Redis: memakai hitungan Redis dan INCR+EXPIRE atomik', async () => {
    getRedisClient.mockReturnValue(redis);
    redis.get.mockResolvedValue('5');
    redis.eval.mockResolvedValue(1);
    const limiter = new LoginRateLimiter();
    const key = await limiter.key('10.0.0.4', 'redis@example.com');

    expect(await limiter.isBlocked(key)).toBe(true);
    await limiter.recordFailure(key);
    expect(redis.eval).toHaveBeenCalledWith(expect.stringContaining('INCR'), 1, key, 900);
    await limiter.clear(key);
    expect(redis.del).toHaveBeenCalledWith(key);
  });

  it('Redis error tidak menjatuhkan login: kembali ke hitungan lokal', async () => {
    getRedisClient.mockReturnValue(redis);
    redis.get.mockRejectedValue(new Error('down'));
    redis.eval.mockRejectedValue(new Error('down'));
    redis.del.mockRejectedValue(new Error('down'));
    const limiter = new LoginRateLimiter();
    const key = await limiter.key('10.0.0.5', 'flaky@example.com');

    expect(await limiter.isBlocked(key)).toBe(false);
    for (let i = 0; i < 5; i++) await limiter.recordFailure(key);
    expect(await limiter.isBlocked(key)).toBe(true);
    await expect(limiter.clear(key)).resolves.toBeUndefined();
    expect(await limiter.isBlocked(key)).toBe(false);
  });
});
