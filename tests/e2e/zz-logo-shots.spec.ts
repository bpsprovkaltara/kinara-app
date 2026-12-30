/** SEMENTARA: tangkapan layar logo untuk ditinjau, dihapus sebelum PR siap. */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/ui-screenshots/logo-${name}.jpg`, type: 'jpeg', quality: 88, animations: 'disabled', caret: 'hide' });
const logo = (page: Page) => page.getByRole('img', { name: 'Kinara', exact: true });

for (const [device, viewport] of [
  ['laptop', { width: 1440, height: 900 }],
  ['ponsel', { width: 390, height: 844 }],
] as const) {
  test.describe(device, () => {
    test.use({ viewport, deviceScaleFactor: 1.5 });

    test(`tamu ${device}`, async ({ page }) => {
      await page.goto('/');
      await expect(logo(page).first()).toBeVisible();
      await page.waitForTimeout(3500);
      await shot(page, `landing-${device}`);
      await page.goto('/login');
      await expect(logo(page).first()).toBeVisible();
      await page.waitForTimeout(2000);
      await shot(page, `login-${device}`);
    });
  });
}

test.describe('masuk', () => {
  test.use({ storageState: storageStatePath('kepala'), deviceScaleFactor: 1.5 });

  test('sidebar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan' })).toBeVisible({ timeout: 25_000 });
    await page.waitForTimeout(2500);
    await shot(page, 'sidebar-laptop');
    await page.getByRole('button', { name: 'Tutup sidebar' }).click();
    await page.waitForTimeout(800);
    await shot(page, 'sidebar-terlipat');
  });

  test('ponsel', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Buka menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Navigasi' })).toBeVisible();
    await page.waitForTimeout(1000);
    await shot(page, 'menu-ponsel');
    await page.goto('/m');
    await expect(logo(page).first()).toBeVisible();
    await page.waitForTimeout(2000);
    await shot(page, 'aplikasi-ponsel');
  });
});
