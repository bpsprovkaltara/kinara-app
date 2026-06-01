/**
 * Modul: Cache: redis.ts
 * Tanggung jawab: Redis / cache-aside untuk performa API.
 */

import Redis from "ioredis";

let redis: Redis | null | undefined;

export function getRedisClient(): Redis | null {
  if (redis !== undefined) return redis;

  const url = process.env.REDIS_URL;
  if (!url) {
    redis = null;
    return redis;
  }

  redis = new Redis(url, {
    enableOfflineQueue: false,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
  });

  redis.on("error", () => {
    // Cache must never make API requests fail.
  });

  return redis;
}
