/**
 * Preload `bun test` (padanan `setupFiles` + `alias` di vitest.config.ts):
 * nilai env non-rahasia khusus tes dan stub `next/server`.
 * DATABASE_URL sengaja tidak diisi di sini; lane integrasi memasangnya sendiri.
 */
import { mock } from 'bun:test';

process.env.NEXTAUTH_SECRET = 'test-secret';
process.env.AUTH_SECRET = 'test-secret';

// Stub minimal pengganti `next/server` untuk tes route-handler (alias Vitest dulu).
mock.module('next/server', () => import('./mocks/next-server'));

/**
 * Padanan API `vi` yang tidak ada di `bun:test`. Bun tidak meng-hoist `vi.mock`,
 * jadi `vi.hoisted` cukup menjalankan fungsinya di tempat; berkas yang mengimpor
 * modul target secara statis harus memakai `await import` setelah `vi.mock`.
 */
import { setSystemTime, vi } from 'bun:test';

const anyVi = vi as unknown as Record<string, unknown>;

anyVi.hoisted = <T>(factory: () => T): T => factory();
// Hanya tipe di Vitest; di Bun mock sudah berupa objek yang sama.
anyVi.mocked = <T>(value: T): T => value;
anyVi.setSystemTime = (value?: number | string | Date) => setSystemTime(value === undefined ? undefined : new Date(value));

const originalEnv = new Map<string, string | undefined>();
anyVi.stubEnv = (name: string, value: string | undefined) => {
  if (!originalEnv.has(name)) originalEnv.set(name, process.env[name]);
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  return vi;
};
anyVi.unstubAllEnvs = () => {
  for (const [name, value] of originalEnv) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  originalEnv.clear();
  return vi;
};

const originalGlobals = new Map<PropertyKey, PropertyDescriptor | undefined>();
anyVi.stubGlobal = (name: PropertyKey, value: unknown) => {
  if (!originalGlobals.has(name)) originalGlobals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  return vi;
};
anyVi.unstubAllGlobals = () => {
  for (const [name, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete (globalThis as Record<PropertyKey, unknown>)[name];
  }
  originalGlobals.clear();
  return vi;
};
