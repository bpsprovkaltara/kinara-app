/**
 * Padanan helper Vitest yang tidak ada di `bun:test` Bun 1.4.x (pola sama
 * dengan menara dan suaraku, ADR 0003 project-rules). Impor eksplisit, bukan
 * monkeypatch `vi`, supaya TypeScript dan pembaca tahu asalnya. Hapus berkas
 * ini begitu Bun stabil menyediakan `vi.hoisted`/`vi.mocked`/`vi.stubEnv`/
 * `vi.stubGlobal` sendiri.
 */
import { vi, type Mock } from 'bun:test';

/** Padanan `vi.hoisted`: `mock.module` Bun memakai live binding, jadi cukup dijalankan. */
export const hoisted = <T>(fn: () => T): T => fn();

/** Padanan `vi.mocked`: hanya penyempitan tipe, tanpa efek runtime. */
export const mocked = <T extends (...args: any[]) => any>(fn: T): Mock<T> => fn as unknown as Mock<T>;

const envAsli = new Map<string, string | undefined>();
/** Padanan `vi.stubEnv`; pulihkan dengan `unstubAllEnvs()`. */
export function stubEnv(nama: string, nilai: string): void {
  if (!envAsli.has(nama)) envAsli.set(nama, process.env[nama]);
  process.env[nama] = nilai;
}
/** Padanan `vi.unstubAllEnvs`. */
export function unstubAllEnvs(): void {
  for (const [nama, asli] of envAsli) {
    if (asli === undefined) delete process.env[nama];
    else process.env[nama] = asli;
  }
  envAsli.clear();
}

const globalAsli = new Map<string, { ada: boolean; nilai: unknown }>();
/** Padanan `vi.stubGlobal`; pulihkan dengan `unstubAllGlobals()`. */
export function stubGlobal(nama: string, nilai: unknown): void {
  const g = globalThis as Record<string, unknown>;
  if (!globalAsli.has(nama)) globalAsli.set(nama, { ada: nama in g, nilai: g[nama] });
  g[nama] = nilai;
}
/** Padanan `vi.unstubAllGlobals`. */
export function unstubAllGlobals(): void {
  const g = globalThis as Record<string, unknown>;
  for (const [nama, { ada, nilai }] of globalAsli) {
    if (ada) g[nama] = nilai;
    else delete g[nama];
  }
  globalAsli.clear();
}

type Fungsi = (...args: any[]) => any;
/**
 * Padanan `vi.spyOn` untuk objek Proxy seperti `PrismaClient` dan delegate
 * modelnya. `vi.spyOn` Bun 1.4 membaca deskriptor milik objek, yang di proxy
 * Prisma bernilai `undefined`, sehingga spy tidak pernah terpasang dan metode
 * asli tetap terpanggil. Di sini nilai asli dibaca lewat `get`, spy (meneruskan
 * ke asli secara bawaan, seperti `vi.spyOn`) dipasang dengan `defineProperty`,
 * dan `mockRestore()` memasang kembali nilai asli itu.
 */
export function spyOnProxy<T extends object, K extends keyof T & string>(
  obj: T,
  kunci: K,
): Mock<T[K] extends Fungsi ? T[K] : Fungsi> {
  const asli = obj[kunci] as unknown as Fungsi;
  const spy = vi.fn((...args: unknown[]) => asli.apply(obj, args));
  Object.defineProperty(obj, kunci, { value: spy, configurable: true, writable: true, enumerable: true });
  // `mockRestore` di prototipe mock Bun read-only; timpa sebagai properti milik spy.
  Object.defineProperty(spy, 'mockRestore', {
    // Pasang kembali nilai asli hasil `get` (bukan `delete`: pada delegate model
    // Prisma, menghapus override ikut menghilangkan metodenya).
    value: () => {
      Object.defineProperty(obj, kunci, { value: asli, configurable: true, writable: true, enumerable: true });
    },
    configurable: true,
  });
  return spy as unknown as Mock<T[K] extends Fungsi ? T[K] : Fungsi>;
}
