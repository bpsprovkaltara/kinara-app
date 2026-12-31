/**
 * Issue 66 — kerangka aplikasi memakai AppShell registry BPS: tautan lompat ke
 * konten, rail desktop yang bisa diciutkan, navigasi mobile 390px, dan keluar.
 * Isi menu per peran dibuktikan role-matrix.spec.ts dan unit navigation.test.ts.
 */
import { expect, test, type Locator } from '@playwright/test';
import { storageStatePath } from './roles';

test.use({ storageState: storageStatePath('kepala') });

test('tautan lompat menjadi fokus pertama dan memindahkan fokus ke konten utama', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('link', { name: 'Ringkasan', exact: true })).toHaveAttribute('aria-current', 'page');

  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Lewati ke konten utama' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main-content')).toBeFocused();
});

test('rail desktop diciutkan, tetap bisa dinavigasi, dan pilihan bertahan setelah muat ulang', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Tutup sidebar' }).click();
  const toggle = page.getByRole('button', { name: 'Buka sidebar' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Buka sidebar' })).toBeVisible();

  // Label tersisa sebagai teks sr-only saat rail diciutkan.
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Proyek', exact: true }).click();
  await expect(page).toHaveURL(/\/proyek$/, { timeout: 25_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Proyek' })).toBeVisible();
});

/** Warna latar elemen dan warna token aksen, dihitung browser dalam format yang sama. */
const accentColors = (target: Locator) =>
  target.evaluate((element) => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'hsl(var(--brand-accent))';
    document.body.append(probe);
    const accent = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { actual: getComputedStyle(element).backgroundColor, accent };
  });

test('tombol ciutkan sidebar dan garis menu aktif memakai aksen oranye', async ({ page }) => {
  await page.goto('/dashboard');
  const toggle = await accentColors(page.getByRole('button', { name: 'Tutup sidebar' }));
  const activeBar = await accentColors(
    page.getByRole('link', { name: 'Ringkasan', exact: true }).locator('span[aria-hidden]').first(),
  );

  expect(toggle.accent).not.toBe('rgba(0, 0, 0, 0)');
  expect(toggle.actual).toBe(toggle.accent);
  expect(activeBar.actual).toBe(activeBar.accent);
});

test.describe('lebar 390px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('menu dibuka dari topbar, berpindah halaman, lalu tertutup', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Tutup sidebar' })).toBeHidden();

    await page.getByRole('button', { name: 'Buka menu' }).click();
    const sheet = page.getByRole('dialog', { name: 'Navigasi' });
    await expect(sheet.getByRole('link', { name: 'Pegawai', exact: true })).toBeVisible();
    await sheet.getByRole('link', { name: 'Tim', exact: true }).click();

    await expect(page).toHaveURL(/\/tim$/);
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Manajemen Tim' })).toBeVisible();
  });
});

test('Keluar mengakhiri sesi dan kembali ke halaman login', async ({ page }) => {
  await page.goto('/dashboard');
  await page.locator('[data-slot="sidebar-account"]').getByRole('button').click();
  await page.getByRole('menuitem', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login/);
});
