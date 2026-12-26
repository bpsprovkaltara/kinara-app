/**
 * Tangkapan layar UI untuk ditinjau manual (bukan uji regresi visual): kotak
 * cari global di kiri topbar, panel hasilnya, dan halaman daftar yang dibuka
 * dari hasil, pada lebar desktop dan layar sempit.
 *
 * Data dari seed demo (prisma/seed.ts) dan akun uji fiktif `kepala` dari
 * storageState project `setup`; tidak ada data pegawai asli. Gambar disimpan di
 * `test-results/ui-screenshots/` dan diunggah CI sebagai artefak `ui-screenshots`.
 */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';
const SEARCH_PLACEHOLDER = 'Cari menu, proyek, kegiatan, pegawai…';
/** Ada di seed demo: nama tim "Tim Statistik …" dan RK Ketua "… Statistik …". */
const QUERY = 'Statistik';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${OUT_DIR}/${name}.png`, animations: 'disabled', caret: 'hide' });

async function openDashboard(page: Page) {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan' })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toBeVisible();
}

async function searchFor(page: Page, query: string) {
  await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(query);
  await expect(page.getByRole('option', { name: /Tim Statistik Sosial/ })).toBeVisible({ timeout: 15_000 });
}

test.use({ storageState: storageStatePath('kepala') });

test.describe('tangkapan layar desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('topbar, hasil cari, dan daftar Tim dari hasil', async ({ page }) => {
    await openDashboard(page);
    await shot(page, '01-desktop-topbar');

    await searchFor(page, QUERY);
    await shot(page, '02-desktop-hasil-cari');

    await page.getByRole('option', { name: /Tim Statistik Sosial/ }).click();
    await expect(page).toHaveURL(/\/tim\?q=Tim%20Statistik%20Sosial/);
    await expect(page.getByRole('heading', { level: 1, name: 'Manajemen Tim' })).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole('row', { name: /Tim Statistik Sosial/ })).toBeVisible({ timeout: 25_000 });
    await shot(page, '03-desktop-tim-dari-hasil');
  });
});

test.describe('tangkapan layar layar sempit', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('topbar dan hasil cari', async ({ page }) => {
    await openDashboard(page);
    await shot(page, '04-sempit-topbar');

    await searchFor(page, QUERY);
    await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toHaveValue(QUERY);
    await shot(page, '05-sempit-hasil-cari');
  });
});
