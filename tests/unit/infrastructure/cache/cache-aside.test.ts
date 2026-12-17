import { describe, expect, it, vi } from 'bun:test';
import {
  bumpCacheVersion,
  cacheAside,
  getCacheVersion,
  type CacheStore,
} from "@/infrastructure/cache/cache-aside";

function createStore(initial: Record<string, string> = {}): CacheStore {
  const values = new Map(Object.entries(initial));

  return {
    get: vi.fn(async (key: string) => values.get(key) ?? null),
    set: vi.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    incr: vi.fn(async (key: string) => {
      const next = Number(values.get(key) ?? "0") + 1;
      values.set(key, String(next));
      return next;
    }),
  };
}

describe("cacheAside", () => {
  it("returns cached JSON without calling the loader", async () => {
    const store = createStore({ "dashboard:key": JSON.stringify({ value: 42 }) });
    const load = vi.fn(async () => ({ value: 99 }));

    const result = await cacheAside({
      key: "dashboard:key",
      ttlSeconds: 60,
      store,
      load,
    });

    expect(result).toEqual({ value: { value: 42 }, cacheStatus: "HIT" });
    expect(load).not.toHaveBeenCalled();
  });

  it("loads and stores data on cache miss", async () => {
    const store = createStore();
    const load = vi.fn(async () => ({ value: 42 }));

    const result = await cacheAside({
      key: "dashboard:key",
      ttlSeconds: 60,
      store,
      load,
    });

    expect(result).toEqual({ value: { value: 42 }, cacheStatus: "MISS" });
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.set).toHaveBeenCalledWith(
      "dashboard:key",
      JSON.stringify({ value: 42 }),
      "EX",
      60,
    );
  });

  it("fails open when the cache store throws", async () => {
    const store: CacheStore = {
      get: vi.fn(async () => {
        throw new Error("redis unavailable");
      }),
      set: vi.fn(),
      incr: vi.fn(),
    };
    const load = vi.fn(async () => ({ value: 42 }));

    const result = await cacheAside({
      key: "dashboard:key",
      ttlSeconds: 60,
      store,
      load,
    });

    expect(result).toEqual({ value: { value: 42 }, cacheStatus: "BYPASS" });
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe("cache versions", () => {
  it("returns zero for missing versions", async () => {
    await expect(getCacheVersion("dashboard", createStore())).resolves.toBe("0");
  });

  it("increments namespace versions", async () => {
    const store = createStore();

    await expect(bumpCacheVersion("dashboard", store)).resolves.toBe(1);
    await expect(getCacheVersion("dashboard", store)).resolves.toBe("1");
  });

  it("fails open for unavailable version store", async () => {
    const store: CacheStore = {
      get: vi.fn(async () => {
        throw new Error("redis unavailable");
      }),
      set: vi.fn(),
      incr: vi.fn(async () => {
        throw new Error("redis unavailable");
      }),
    };

    await expect(getCacheVersion("dashboard", store)).resolves.toBe("0");
    await expect(bumpCacheVersion("dashboard", store)).resolves.toBe(0);
  });
});
