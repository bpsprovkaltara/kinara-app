/** SEMENTARA: performa halaman depan dengan kain tenun WebGL aktif (lihat `perf-landing.ts`). */
import { expect, test } from '@playwright/test';
import { ukur } from './perf-landing';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('performa halaman depan dengan WebGL, desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  for (const run of [1, 2, 3]) {
    test(`putaran ${run}`, async ({ page }) => {
      test.setTimeout(90_000);
      const hasil = await ukur(page, 'webgl-desktop', 1);
      expect(hasil.gulir.jumlah).toBeGreaterThan(0);
    });
  }
});

test.describe('performa halaman depan dengan WebGL, ponsel CPU 4x lebih lambat', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  for (const run of [1, 2, 3]) {
    test(`putaran ${run}`, async ({ page }) => {
      test.setTimeout(90_000);
      const hasil = await ukur(page, 'webgl-ponsel-cpu4x', 4);
      expect(hasil.gulir.jumlah).toBeGreaterThan(0);
    });
  }
});
