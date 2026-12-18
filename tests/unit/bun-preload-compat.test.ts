import { afterEach, describe, expect, it, vi } from 'bun:test';

// Shim `vi` untuk Bun dipasang tests/bun-preload.ts; di Vitest API aslinya dipakai.
describe('padanan API vi untuk bun test', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('vi.hoisted mengembalikan hasil fungsi', () => {
    // Lewat variabel: transformasi Vitest menolak vi.hoisted di dalam it().
    const { hoisted } = vi as unknown as { hoisted: <T>(factory: () => T) => T };
    expect(hoisted(() => ({ nilai: 1 }))).toEqual({ nilai: 1 });
  });

  it('vi.stubEnv memasang env dan unstubAllEnvs memulihkan nilai awal, termasuk yang tadinya tidak ada', () => {
    process.env.KINARA_COMPAT_ADA = 'awal';
    delete process.env.KINARA_COMPAT_TIDAK_ADA;
    vi.stubEnv('KINARA_COMPAT_ADA', 'diganti');
    vi.stubEnv('KINARA_COMPAT_TIDAK_ADA', 'baru');
    expect(process.env.KINARA_COMPAT_ADA).toBe('diganti');
    expect(process.env.KINARA_COMPAT_TIDAK_ADA).toBe('baru');
    vi.unstubAllEnvs();
    expect(process.env.KINARA_COMPAT_ADA).toBe('awal');
    expect(process.env.KINARA_COMPAT_TIDAK_ADA).toBeUndefined();
    delete process.env.KINARA_COMPAT_ADA;
  });

  it('vi.stubGlobal memasang global dan unstubAllGlobals memulihkan yang asli', () => {
    const asli = globalThis.fetch;
    vi.stubGlobal('fetch', () => 'palsu');
    expect(globalThis.fetch()).toBe('palsu');
    vi.stubGlobal('kinaraCompatBaru', 7);
    vi.unstubAllGlobals();
    expect(globalThis.fetch).toBe(asli);
    expect('kinaraCompatBaru' in globalThis).toBe(false);
  });

  it('vi.setSystemTime menggeser Date.now', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-02T03:04:05Z'));
    expect(new Date().toISOString()).toBe('2026-01-02T03:04:05.000Z');
    vi.useRealTimers();
  });
});
