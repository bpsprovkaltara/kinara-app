/**
 * Delegasi tanpa siklus manual, di Chromium sungguhan dengan data demo seed
 * (akun ketua1@kinara.dev, semua nama fiktif): halaman Delegasi Tugas hanya
 * menampilkan status minggu ini dan jumlah tugas per anggota, satu form
 * "Bagikan tugas" (untuk kapan, untuk siapa, kegiatan, tugas + hari tenggat),
 * dan siklus minggu ini dibuat + dirilis server saat tugas pertama disimpan.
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

  // Satu tombol "Bagikan tugas" per tim; tiap anggota menampilkan jumlah tugas minggu ini
  await expect(page.getByText(/di Kinara minggu ini/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delegasi Massal' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bagikan tugas', exact: true }).first().click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Untuk kapan?')).toBeVisible();
  await expect(sheet.getByRole('radio', { name: /Minggu ini/ })).toHaveAttribute('aria-checked', 'true');
  await expect(sheet.getByText('Untuk siapa?')).toBeVisible();
  // Tidak ada lagi pilihan RK Anggota / mode penugasan
  await expect(sheet.getByText('RK Anggota')).toHaveCount(0);
  await expect(sheet.getByText('Mode Penugasan')).toHaveCount(0);
  // Tunggu animasi geser sheet selesai agar tangkapan layar tidak setengah jalan.
  await selesaiAnimasi(sheet);
  await page.screenshot({ path: `${SHOTS}/03-form-bagikan.png` });

  const anggota = sheet.getByRole('checkbox');
  await anggota.nth(0).click();
  await anggota.nth(1).click();
  await expect(anggota.nth(0)).toHaveAttribute('aria-checked', 'true');
  // Tim demo punya banyak kegiatan, jadi belum ada yang terpilih otomatis
  await sheet.getByRole('combobox', { name: 'Kegiatan' }).click();
  await page.getByRole('option').first().click();
  await sheet.getByRole('textbox', { name: 'Nama tugas 1' }).fill('Rekap hasil pencacahan minggu ini (demo)');
  // Tenggat berupa pilihan hari dalam minggu ini, satu sudah terpilih bawaan
  await expect(sheet.getByRole('radiogroup', { name: 'Tenggat tugas 1' }).getByRole('radio', { checked: true })).toHaveCount(1);
  await page.screenshot({ path: `${SHOTS}/04-form-terisi.png`, fullPage: true });

  const saved = page.waitForResponse(
    (res) => res.url().includes('/api/v1/aktivitas/bulk') && res.request().method() === 'POST',
  );
  await sheet.getByRole('button', { name: 'Bagikan 2 tugas ke 2 anggota' }).click();
  expect((await saved).ok()).toBe(true);
  await expect(sheet).toBeHidden();

  // Siklus minggu ini dibuat dan dirilis server saat tugas disimpan; jumlah tugas tampil per anggota
  await expect(page.getByText('Berjalan', { exact: true }).first()).toBeVisible();
  // Jumlah mengikuti apa yang dilihat anggota (RK bersama di data demo bisa menambah jumlah rekan)
  await expect(page.getByText(/^\d+ tugas tercatat di Kinara minggu ini$/).first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/05-setelah-bagikan.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /^Bagikan tugas ke / }).first().click();
  await expect(page.getByRole('dialog').getByText('Untuk siapa?')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('checkbox', { checked: true })).toHaveCount(1);
  await selesaiAnimasi(page.getByRole('dialog'));
  await page.screenshot({ path: `${SHOTS}/06-ponsel-form.png` });
});
