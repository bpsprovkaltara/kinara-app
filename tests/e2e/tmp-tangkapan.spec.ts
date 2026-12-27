// SEMENTARA: tangkapan layar untuk ditinjau, dihapus sebelum PR siap.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { submitLogin } from './roles';

async function shot(page: Page, name: string) {
  await page.waitForTimeout(900);
  const path = `test-results/tmp/${name}.png`;
  await page.screenshot({ path, animations: 'disabled', caret: 'hide' });
  const lines = readFileSync(path).toString('base64').match(/.{1,3000}/g)!;
  console.log([`SHOT-BEGIN ${name}.png`, ...lines, 'SHOT-END'].join('\n'));
}

async function open(page: Page, who: string) {
  await submitLogin(page, `${who}@kinara.dev`, who);
  await page.waitForURL((url) => url.pathname === '/task');
  await expect(page.getByRole('row').nth(2)).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText(/^KIPAPP: (?!memeriksa)/)).toBeVisible();
}

test.describe('laptop', () => {
  test.use({ viewport: { width: 1366, height: 768 } });
  test('tmp anggota', async ({ page }) => {
    await open(page, 'anggota1');
    await shot(page, 'laptop-tabel');
    await page.getByRole('tab', { name: 'Board' }).click();
    await shot(page, 'laptop-board');
    await page.getByRole('tab', { name: 'Calendar' }).click();
    await shot(page, 'laptop-kalender');
  });
  test('tmp ketua', async ({ page }) => {
    await submitLogin(page, 'ketua1@kinara.dev', 'ketua1');
    await page.waitForURL((url) => url.pathname !== '/login');
    await page.goto('/task');
    await expect(page.getByRole('group', { name: 'Filter pelaksana' })).toBeVisible();
    await shot(page, 'laptop-ketua');
  });
});

test.describe('ponsel', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  });
  test('tmp ponsel', async ({ page }) => {
    await open(page, 'anggota1');
    await shot(page, 'ponsel-tabel');
  });
});
