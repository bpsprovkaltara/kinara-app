/**
 * Modul: rate limit kegagalan login mobile.
 * Redis dipakai bila tersedia; fallback lokal dibatasi agar tidak tumbuh tanpa batas.
 */

import { getRedisClient } from '@/infrastructure/cache/redis';

const WINDOW_SECONDS = 15 * 60;
const MAX_FAILURES = 5;
// Bucket per-IP lebih longgar: menahan brute-force terdistribusi tanpa
// mengunci satu email akibat traffic sah dari IP bersama (NAT/kantor).
const MAX_IP_FAILURES = 30;
const MAX_LOCAL_KEYS = 5_000;
const localFailures = new Map<string, { count: number; expiresAt: number }>();

async function hashKey(ip: string, email: string): Promise<string> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET belum dikonfigurasi');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${ip}:${email}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function pruneLocal(now: number): void {
  for (const [key, entry] of localFailures) if (entry.expiresAt <= now) localFailures.delete(key);
  while (localFailures.size >= MAX_LOCAL_KEYS) localFailures.delete(localFailures.keys().next().value as string);
}

async function redisCount(key: string): Promise<number | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    return Number((await redis.get(key)) ?? 0);
  } catch {
    return null;
  }
}

/** Rate limiter failure-only dengan identitas email yang di-HMAC. */
export class LoginRateLimiter {
  async key(ip: string, email: string): Promise<string> {
    return `auth:mobile:${await hashKey(ip, email.trim().toLowerCase())}`;
  }

  /** Bucket sekunder per-IP (tanpa email) — melindungi saat TRUST_PROXY aktif. */
  async ipKey(ip: string): Promise<string> {
    return `auth:mobile:ip:${ip}`;
  }

  /** Jumlah kegagalan tertinggi antara Redis dan fallback lokal untuk satu key. */
  private async failureCount(key: string): Promise<number> {
    const count = await redisCount(key);
    const entry = localFailures.get(key);
    const localCount = entry && entry.expiresAt > Date.now() ? entry.count : 0;
    return Math.max(count ?? 0, localCount);
  }

  async isBlocked(key: string): Promise<boolean> {
    return (await this.failureCount(key)) >= MAX_FAILURES;
  }

  /** Bucket per-IP memakai ambang lebih longgar (MAX_IP_FAILURES). */
  async isBlockedIp(key: string): Promise<boolean> {
    return (await this.failureCount(key)) >= MAX_IP_FAILURES;
  }

  async recordFailure(key: string): Promise<void> {
    const now = Date.now();
    pruneLocal(now);
    const current = localFailures.get(key);
    localFailures.set(key, { count: current && current.expiresAt > now ? current.count + 1 : 1, expiresAt: current?.expiresAt && current.expiresAt > now ? current.expiresAt : now + WINDOW_SECONDS * 1000 });
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.eval("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n", 1, key, WINDOW_SECONDS);
        return;
      } catch {
        // Redis tidak tersedia: lanjut ke fallback bounded.
      }
    }
  }

  async clear(key: string): Promise<void> {
    localFailures.delete(key);
    try { await getRedisClient()?.del(key); } catch { /* Keberhasilan login tidak boleh gagal karena Redis. */ }
  }
}

export const loginRateLimiter = new LoginRateLimiter();
