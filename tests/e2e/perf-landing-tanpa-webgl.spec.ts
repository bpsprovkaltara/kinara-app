/**
 * SEMENTARA: performa halaman depan tanpa WebGL, sehingga yang terukur hanya
 * halaman dan gerak Motion (kain tampil sebagai gambar diam). Lihat `perf-landing.ts`.
 */
import { expect, test } from '@playwright/test';
import { ukur } from './perf-landing';

test.use({ storageState: { cookies: [], origins: [] }, launchOptions: { args: ['--disable-3d-apis'] } });

test.describe('performa halaman depan tanpa WebGL, desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  for (const run of [1, 2, 3]) {
    test(`putaran ${run}`, async ({ page }) => {
      test.setTimeout(90_000);
      const hasil = await ukur(page, 'tanpa-webgl-desktop', 1);
      expect(hasil.gulir.jumlah).toBeGreaterThan(0);
    });
  }
});

test.describe('performa halaman depan tanpa WebGL, ponsel CPU 4x lebih lambat', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  for (const run of [1, 2, 3]) {
    test(`putaran ${run}`, async ({ page }) => {
      test.setTimeout(90_000);
      const hasil = await ukur(page, 'tanpa-webgl-ponsel-cpu4x', 4);
      expect(hasil.gulir.jumlah).toBeGreaterThan(0);
    });
  }
});
