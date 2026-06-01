/**
 * Modul: Cache: cache-aside.ts
 * Tanggung jawab: Redis / cache-aside untuk performa API.
 */

import { getRedisClient } from "@/infrastructure/cache/redis";

export type CacheStatus = "HIT" | "MISS" | "BYPASS";

export interface CacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", ttlSeconds: number): Promise<unknown>;
  incr(key: string): Promise<number>;
}

interface CacheAsideOptions<T> {
  key: string;
  ttlSeconds: number;
  load: () => Promise<T>;
  store?: CacheStore | null;
}

function versionKey(namespace: string): string {
  return `cache-version:${namespace}`;
}

function stringify(value: unknown): string {
  return JSON.stringify(value, (_key, current) =>
    typeof current === "bigint" ? current.toString() : current,
  );
}

function resolveStore(store?: CacheStore | null): CacheStore | null {
  if (store !== undefined) return store;
  return getRedisClient();
}

export async function cacheAside<T>({
  key,
  ttlSeconds,
  load,
  store,
}: CacheAsideOptions<T>): Promise<{ value: T; cacheStatus: CacheStatus }> {
  const cacheStore = resolveStore(store);
  if (!cacheStore || ttlSeconds <= 0) {
    return { value: await load(), cacheStatus: "BYPASS" };
  }

  try {
    const cached = await cacheStore.get(key);
    if (cached) {
      return { value: JSON.parse(cached) as T, cacheStatus: "HIT" };
    }
  } catch {
    return { value: await load(), cacheStatus: "BYPASS" };
  }

  const value = await load();

  try {
    await cacheStore.set(key, stringify(value), "EX", ttlSeconds);
  } catch {
    return { value, cacheStatus: "BYPASS" };
  }

  return { value, cacheStatus: "MISS" };
}

export async function getCacheVersion(
  namespace: string,
  store?: CacheStore | null,
): Promise<string> {
  const cacheStore = resolveStore(store);
  if (!cacheStore) return "0";

  try {
    return (await cacheStore.get(versionKey(namespace))) ?? "0";
  } catch {
    return "0";
  }
}

export async function bumpCacheVersion(
  namespace: string,
  store?: CacheStore | null,
): Promise<number> {
  const cacheStore = resolveStore(store);
  if (!cacheStore) return 0;

  try {
    return await cacheStore.incr(versionKey(namespace));
  } catch {
    return 0;
  }
}

export async function bumpCacheVersions(namespaces: string[]): Promise<void> {
  await Promise.all(namespaces.map((namespace) => bumpCacheVersion(namespace)));
}
