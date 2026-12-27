import { expect, test, type Page } from '@playwright/test';
import { submitLogin } from './roles';

const OUT_DIR = 'test-results/status-kipapp';

async function shotAktivitas(page: Page, name: string) {
  await submitLogin(page, 'anggota1@kinara.dev', 'anggota1');
  await page.waitForURL((url) => url.pathname === '/task');
  await expect(page.getByRole('row').nth(2)).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText(/Belum terpasang|tidak didukung/).first()).toBeVisible();
  await page.waitForTimeout(800);
  const top = (await page.getByRole('table').first().boundingBox())!.y;
  console.log(`SHOT-INFO ${name} table-top=${Math.round(top)}`);
  await page.screenshot({ path: `${OUT_DIR}/${name}.png`, animations: 'disabled', caret: 'hide' });
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1366, height: 768 } });
  test('sebelum desktop', async ({ page }) => shotAktivitas(page, 'sebelum-desktop'));
});

test.describe('ponsel', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  });
  test('sebelum ponsel', async ({ page }) => shotAktivitas(page, 'sebelum-ponsel'));
});
