/**
 * Rekaman gerak (motion standard BPS Kaltara T1–T7) untuk ditinjau manual.
 * Bukan uji regresi visual: tiap langkah diberi jeda ±700ms agar transisi halaman,
 * sidebar, dialog, sheet, popover, dan tab terlihat di video. Asersi sengaja ringan
 * (elemen tampil/tertutup) supaya tidak rapuh. Data dari seed demo (prisma/seed.ts),
 * akun dari storageState project `setup`.
 *
 * Video tersimpan di `test-results/artifacts/<tes>/video.webm` (outputDir di
 * playwright.config.ts) dan diunggah CI sebagai artefak `motion-recording`.
 */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

/** Jeda tetap khusus rekaman: memberi waktu animasi (≤320ms) selesai dan terlihat di video. */
const MOTION_PAUSE_MS = 700;
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, MOTION_PAUSE_MS));

/** Navigasi lewat sidebar desktop (label tautan persis seperti di menu). */
async function navigateViaSidebar(page: Page, label: string, heading: string) {
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: label, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({ timeout: 25_000 });
  await pause();
}

test.use({ storageState: storageStatePath('kepala') });

// Playwright menolak `video` di dalam describe (memaksa worker baru), jadi diatur sekali per berkas.
// Rekaman ponsel ikut 1280x720; halaman 390px diperkecil agar muat.
test.use({ video: { mode: 'on', size: { width: 1280, height: 720 } } });

test.describe('rekaman gerak desktop', () => {
  test.use({
    viewport: { width: 1280, height: 720 },
  });

  test('navigasi, sidebar, dialog, sheet, popover, dan tab', async ({ page }) => {
    test.setTimeout(120_000);

    await test.step('transisi halaman lewat sidebar', async () => {
      await page.goto('/dashboard');
      await expect(page.getByText('Indikator Kinerja Individu JPT').first()).toBeVisible();
      await pause();
      await navigateViaSidebar(page, 'Proyek', 'Proyek');
      await navigateViaSidebar(page, 'Pegawai', 'Pegawai');
      await navigateViaSidebar(page, 'Tim', 'Manajemen Tim');
    });

    await test.step('sidebar diciutkan lalu dibuka lagi', async () => {
      await page.getByRole('button', { name: 'Tutup sidebar' }).click();
      await expect(page.getByRole('button', { name: 'Buka sidebar' })).toBeVisible();
      await pause();
      await page.getByRole('button', { name: 'Buka sidebar' }).click();
      await expect(page.getByRole('button', { name: 'Tutup sidebar' })).toBeVisible();
      await pause();
    });

    await test.step('dialog formulir dan dialog konfirmasi', async () => {
      await expect(page.getByText('Nama Tim').first()).toBeVisible();
      await page.getByRole('button', { name: 'Tambah Tim' }).click();
      const formDialog = page.getByRole('dialog').filter({ hasText: 'Buat Tim Baru' });
      await expect(formDialog).toBeVisible();
      await pause();
      await page.keyboard.press('Escape');
      await expect(formDialog).toBeHidden();
      await pause();

      await page.getByRole('button', { name: /^Hapus tim / }).first().click();
      const confirmDialog = page.getByRole('dialog').filter({ hasText: 'Hapus Tim' });
      await expect(confirmDialog).toBeVisible();
      await pause();
      await page.keyboard.press('Escape');
      await expect(confirmDialog).toBeHidden();
      await pause();
    });

    await test.step('popover notifikasi', async () => {
      await page.getByRole('button', { name: /^Notifikasi/ }).click();
      // Judul panel popover; tombol pemicu hanya punya aria-label, bukan teks.
      await expect(page.getByText('Notifikasi', { exact: true })).toBeVisible();
      await pause();
      await page.keyboard.press('Escape');
      await pause();
    });

    await test.step('sheet tambah aktivitas, filter chip, dan tab tampilan', async () => {
      await page.goto('/task');
      await expect(page.getByRole('heading', { level: 1, name: 'Aktivitas Saya' })).toBeVisible();
      await pause();

      await page.getByRole('button', { name: 'Tambah Aktivitas', exact: true }).click();
      const sheet = page.getByRole('dialog', { name: 'Tambah Aktivitas' });
      await expect(sheet).toBeVisible();
      await pause();
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await pause();

      const inProgress = page.getByRole('group', { name: 'Filter status' }).getByRole('button', { name: /^In Progress/ });
      await inProgress.click();
      await expect(inProgress).toHaveAttribute('aria-pressed', 'true');
      await pause();
      await inProgress.click();
      await expect(inProgress).toHaveAttribute('aria-pressed', 'false');
      await pause();

      const views = page.getByRole('tablist', { name: 'Tampilan aktivitas' });
      for (const view of ['Board', 'Calendar', 'Table']) {
        await views.getByRole('tab', { name: view }).click();
        await expect(views.getByRole('tab', { name: view })).toHaveAttribute('aria-selected', 'true');
        await pause();
      }
    });

    await test.step('daftar → detail proyek dan tab Radix', async () => {
      await navigateViaSidebar(page, 'Proyek', 'Proyek');
      await page.getByRole('link', { name: /^Lihat detail / }).first().click();
      await expect(page.getByRole('heading', { level: 1, name: 'Detail Proyek' })).toBeVisible({ timeout: 25_000 });
      await pause();
      for (const tab of ['RK Anggota', 'Anggota Proyek']) {
        await page.getByRole('tab', { name: tab }).click();
        await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
        await pause();
      }
    });
  });
});

test.describe('rekaman gerak ponsel 390px', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  });

  test('menu mobile dibuka, ditutup, lalu dipakai berpindah halaman', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Buka menu' })).toBeVisible();
    await pause();

    const sheet = page.getByRole('dialog', { name: 'Navigasi' });
    await page.getByRole('button', { name: 'Buka menu' }).click();
    await expect(sheet).toBeVisible();
    await pause();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await pause();

    await page.getByRole('button', { name: 'Buka menu' }).click();
    await expect(sheet.getByRole('link', { name: 'Tim', exact: true })).toBeVisible();
    await pause();
    await sheet.getByRole('link', { name: 'Tim', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Manajemen Tim' })).toBeVisible();
    await pause();
  });
});
