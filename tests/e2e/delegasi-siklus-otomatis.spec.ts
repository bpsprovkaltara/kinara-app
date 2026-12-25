/**
 * Delegasi tanpa siklus manual, di Chromium sungguhan dengan data demo seed
 * (akun ketua1@kinara.dev, semua nama fiktif): halaman Delegasi Tugas hanya
 * menampilkan status minggu ini, form delegasi bertanya "Untuk kapan?", dan
 * siklus minggu ini dibuat + dirilis server saat tugas pertama disimpan.
 * Tangkapan layar disimpan di test-results/delegasi-siklus/ untuk ditinjau.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { submitLogin } from './roles';

const SHOTS = 'test-results/delegasi-siklus';

async function selesaiAnimasi(locator: Locator) {
  await locator.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
}

async function masukSebagaiKetua(page: Page) {
  await submitLogin(page, 'ketua1@kinara.dev', 'ketua1');
  await page.waitForURL((url) => url.pathname !== '/login');
}

test('ketua tim mendelegasikan tanpa membuat atau merilis siklus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await masukSebagaiKetua(page);
  await page.goto('/delegasi-tugas');

  const statusMingguIni = page.getByText(/^Minggu ini, /).first();
  await expect(statusMingguIni).toBeVisible();
  await expect(page.getByText('Siklus mingguan dibuka dan ditutup otomatis. Anda cukup membagi tugas.').first()).toBeVisible();
  // Tombol buat/rilis siklus tidak lagi tampil di luar "Atur siklus"
  await expect(page.getByRole('button', { name: 'Rilis sekarang' })).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/01-delegasi-tugas.png` });

  const atur = page.getByRole('button', { name: /Atur siklus/ }).first();
  await atur.click();
  await expect(page.getByRole('button', { name: 'Buka minggu depan' }).first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/02-atur-siklus.png` });
  await atur.click();

  await page.getByRole('button', { name: 'Delegasi Tugas', exact: true }).first().click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Untuk kapan?')).toBeVisible();
  await expect(sheet.getByRole('radio', { name: /Minggu ini/ })).toHaveAttribute('aria-checked', 'true');
  // Mode Penugasan dan Jenis Periode diganti satu pertanyaan
  await expect(sheet.getByText('Mode Penugasan')).toHaveCount(0);
  await expect(sheet.getByText('Output', { exact: true })).toHaveCount(0);
  // Tunggu animasi geser sheet selesai agar tangkapan layar tidak setengah jalan.
  await selesaiAnimasi(sheet);
  await page.screenshot({ path: `${SHOTS}/03-form-delegasi.png` });

  await sheet.getByRole('button', { name: 'Kegiatan', exact: true }).click();
  await sheet.getByRole('combobox').filter({ hasText: 'Pilih kegiatan' }).click();
  await page.getByRole('option').first().click();
  await sheet.getByPlaceholder('Nama tugas 1...').fill('Rekap hasil pencacahan minggu ini (demo)');
  await sheet.getByRole('button', { name: 'Detail lain' }).click();
  await expect(sheet.getByText('Output', { exact: true })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/04-form-terisi.png` });

  const saved = page.waitForResponse(
    (res) => res.url().includes('/api/v1/aktivitas/bulk') && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Delegasikan Tugas' }).click();
  expect((await saved).ok()).toBe(true);
  await expect(sheet).toBeHidden();

  // Siklus minggu ini dibuat dan dirilis server saat tugas disimpan
  await expect(page.getByText('Berjalan', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/05-setelah-delegasi.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Delegasi Tugas', exact: true }).first().click();
  await expect(page.getByRole('dialog').getByText('Untuk kapan?')).toBeVisible();
  await selesaiAnimasi(page.getByRole('dialog'));
  await page.screenshot({ path: `${SHOTS}/06-ponsel-form.png` });
});
