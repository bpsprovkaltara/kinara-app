/** Satu-satunya spec yang menguji form login; spec lain memakai storageState. */
import { expect, test } from '@playwright/test';
import { expectNoSeriousA11yViolations } from './accessibility';
import { submitLogin as submit, TEST_PASSWORD } from './roles';

test.describe('form login', () => {
  test('akun pegawai aktif langsung masuk ke Aktivitas Saya', async ({ page }) => {
    await submit(page, 'pegawai@test.local', TEST_PASSWORD);
    await page.waitForURL((url) => url.pathname === '/task');
    await expect(page.getByRole('navigation').first()).toBeVisible();
  });

  test('sandi salah ditolak dan tetap di halaman login', async ({ page }) => {
    await submit(page, 'pegawai@test.local', 'salah-sandi');
    await expect(page.getByText('Email atau password salah')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  for (const email of ['nonaktif@test.local', 'tanpaunit@test.local']) {
    test(`${email} ditolak`, async ({ page }) => {
      await submit(page, email, TEST_PASSWORD);
      await expect(page.getByText(/Email atau password salah|tidak aktif/)).toBeVisible();
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test('tamu melihat halaman depan lalu menuju login', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: /Kerja setiap hari/ })).toBeVisible();
    // Kontras dinilai setelah gerak masuk selesai; tombol hero (opacity di pembungkusnya) muncul paling akhir.
    await expect(page.getByRole('link', { name: 'Masuk ke Kinara' }).first().locator('..')).toHaveCSS('opacity', '1');
    await expectNoSeriousA11yViolations(page);
    await page.getByRole('link', { name: 'Masuk ke Kinara' }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Masuk ke Kinara' })).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });

  test('tanpa sesi, dashboard dialihkan ke login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
