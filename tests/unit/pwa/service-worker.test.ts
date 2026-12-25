import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const SW_SOURCE = readFileSync(path.resolve(import.meta.dir, '../../../public/sw.js'), 'utf8');
const ORIGIN = 'https://kinara.test';

type Listener = (event: Record<string, unknown>) => void;

/** Cache API tiruan berbasis Map, cukup untuk aturan cache service worker. */
function createCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    const key = (req: Request | string) => (typeof req === 'string' ? new URL(req, ORIGIN).href : req.url);
    return {
      match: async (req: Request | string) => store.get(key(req))?.clone(),
      put: async (req: Request | string, res: Response) => void store.set(key(req), res),
      addAll: async (urls: string[]) => {
        for (const url of urls) store.set(key(url), new Response(`precache ${url}`));
      },
      keys: async () => [...store.keys()].map((url) => new Request(url)),
      delete: async (req: Request) => store.delete(req.url),
    };
  };
  return {
    stores,
    api: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
      match: async (req: Request | string) => {
        for (const name of stores.keys()) {
          const hit = await (await open(name)).match(req);
          if (hit) return hit;
        }
        return undefined;
      },
    },
  };
}

function loadWorker(fetchImpl: (req: Request) => Promise<Response>) {
  const listeners = new Map<string, Listener>();
  const caches = createCaches();
  const self = {
    location: new URL(ORIGIN),
    addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
    skipWaiting: mock(() => Promise.resolve()),
    clients: { claim: mock(() => Promise.resolve()) },
  };
  const context = vm.createContext({ self, caches: caches.api, fetch: fetchImpl, URL, Request, Response, Promise });
  vm.runInContext(SW_SOURCE, context);

  async function dispatchFetch(request: Request) {
    let responded: Promise<Response> | undefined;
    listeners.get('fetch')!({ request, respondWith: (p: Promise<Response>) => (responded = p) });
    return responded;
  }
  async function dispatch(type: string, extra: Record<string, unknown> = {}) {
    let pending: Promise<unknown> | undefined;
    listeners.get(type)!({ waitUntil: (p: Promise<unknown>) => (pending = p), ...extra });
    await pending;
  }
  return { self, caches, dispatchFetch, dispatch };
}

function navigation(pathname: string) {
  return new Request(`${ORIGIN}${pathname}`, { mode: 'navigate' as RequestMode });
}

describe('service worker Kinara mobile', () => {
  let network: ReturnType<typeof mock<(req: Request) => Promise<Response>>>;

  beforeEach(() => {
    network = mock(async (req: Request) => new Response(`network ${new URL(req.url).pathname}`));
  });

  it('tidak pernah menyentuh permintaan API maupun metode selain GET', async () => {
    const sw = loadWorker(network);
    expect(await sw.dispatchFetch(new Request(`${ORIGIN}/api/v1/aktivitas`))).toBeUndefined();
    expect(await sw.dispatchFetch(new Request(`${ORIGIN}/m`, { method: 'POST' }))).toBeUndefined();
    expect(await sw.dispatchFetch(new Request('https://lain.test/_next/static/a.js'))).toBeUndefined();
  });

  it('memuat navigasi dari jaringan tanpa menyimpan HTML halaman', async () => {
    const sw = loadWorker(network);
    const res = await sw.dispatchFetch(navigation('/m/tugas'));
    expect(await res!.text()).toBe('network /m/tugas');
    for (const store of sw.caches.stores.values()) {
      expect([...store.keys()].some((url) => url.endsWith('/m/tugas'))).toBe(false);
    }
  });

  it('menampilkan halaman offline saat navigasi gagal karena tidak ada koneksi', async () => {
    const sw = loadWorker(async () => {
      throw new TypeError('Failed to fetch');
    });
    await sw.dispatch('install');
    const res = await sw.dispatchFetch(navigation('/m'));
    expect(await res!.text()).toBe('precache /offline.html');
  });

  it('menyajikan aset statis dari cache setelah pengambilan pertama', async () => {
    const sw = loadWorker(network);
    const asset = () => new Request(`${ORIGIN}/_next/static/chunks/app.js`);
    expect(await (await sw.dispatchFetch(asset()))!.text()).toBe('network /_next/static/chunks/app.js');
    expect(await (await sw.dispatchFetch(asset()))!.text()).toBe('network /_next/static/chunks/app.js');
    expect(network).toHaveBeenCalledTimes(1);
  });

  it('menghapus cache versi lama saat aktif dan hanya melompati tunggu atas permintaan', async () => {
    const sw = loadWorker(network);
    await sw.caches.api.open('kinara-pwa-v0-static');
    await sw.dispatch('install');
    await sw.dispatch('activate');
    expect([...sw.caches.stores.keys()]).toEqual(['kinara-pwa-v1-static']);
    expect(sw.self.clients.claim).toHaveBeenCalled();

    expect(sw.self.skipWaiting).not.toHaveBeenCalled();
    await sw.dispatch('message', { data: { type: 'LAIN' } });
    expect(sw.self.skipWaiting).not.toHaveBeenCalled();
    await sw.dispatch('message', { data: { type: 'SKIP_WAITING' } });
    expect(sw.self.skipWaiting).toHaveBeenCalledTimes(1);
  });
});
