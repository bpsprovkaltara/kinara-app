import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/ui-screenshots/${name}.png`, animations: 'disabled', caret: 'hide' });
async function dash(page: Page) {
  await page.goto('/dashboard');
  await expect(page.getByText('Indikator Kinerja Individu JPT').first()).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('Total proyek').first()).toBeVisible();
}
async function selectMembers(page: Page) {
  await page.goto('/tim');
  await page.locator('button[title="Kelola Anggota"]').first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Kelola Anggota Tim' });
  const boxes = dialog.locator('table tbody tr').getByRole('checkbox');
  await expect(boxes.first()).toBeVisible({ timeout: 25_000 });
  await boxes.first().click();
  if ((await boxes.count()) > 1) await boxes.nth(1).click();
  await expect(dialog.getByText(/\d+ dipilih/)).toBeVisible();
}
test.use({ storageState: storageStatePath('kepala') });
test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('sidebar', async ({ page }) => {
    await dash(page);
    await shot(page, '01-desktop-sidebar');
    await page.getByRole('button', { name: 'Tutup sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Buka sidebar' })).toBeVisible();
    await shot(page, '02-desktop-ciut');
  });
  test('gelap', async ({ page }) => {
    await dash(page);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await shot(page, '03-token-gelap');
  });
  test('anggota', async ({ page }) => { await selectMembers(page); await shot(page, '04-desktop-anggota-terpilih'); });
  for (const p of ['task', 'proyek', 'pegawai', 'rencana-kinerja', 'integrasi/kipapp'])
    test(`halaman ${p}`, async ({ page }) => {
      await page.goto(`/${p}`);
      await expect(page.getByRole('button', { name: 'Tutup sidebar' })).toBeVisible({ timeout: 25_000 });
      await expect(page.locator('main .skeleton, main [role=status]')).toHaveCount(0, { timeout: 15_000 }).catch(() => {});
      await shot(page, `1-${p.replace('/', '-')}`);
    });
});
test.describe('ponsel', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('menu', async ({ page }) => {
    await dash(page);
    await page.getByRole('button', { name: 'Buka menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Navigasi' }).getByRole('link', { name: 'Tim', exact: true })).toBeVisible();
    await shot(page, '05-ponsel-menu');
  });
  test('anggota', async ({ page }) => { await selectMembers(page); await shot(page, '06-ponsel-anggota-terpilih'); });
  test('m', async ({ page }) => {
    await page.goto('/m');
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeVisible();
    await shot(page, '07-ponsel-m');
  });
});
