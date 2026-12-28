/**
 * Rekaman gerak dan tangkapan layar halaman depan (`/`) untuk ditinjau manual,
 * bukan uji regresi visual. Tamu tanpa sesi; semua nama di halaman ini contoh
 * statis di kode, bukan data pegawai.
 *
 * Bingkai "-bergerak" sengaja diambil di tengah animasi Motion; bingkai lain
 * setelah gerak selesai. Gambar ke `test-results/ui-screenshots/` (artefak
 * `ui-screenshots`), video ke `test-results/artifacts/motion-recording-landing-*`
 * (artefak `motion-recording`).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const OUT_DIR = 'test-results/ui-screenshots';
/** Jeda tetap khusus rekaman, seperti `motion-recording.spec.ts`. */
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** `animations: 'allow'` supaya bingkai di tengah gerak tidak dilompatkan ke akhir. */
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT_DIR}/${name}.png`, animations: 'allow', caret: 'hide' });

/** Lompat langsung (tanpa gulir halus) agar gerak masuk bagian itu terekam dari awal; sisakan ruang di atas judulnya. */
const jumpTo = (target: Locator) =>
  target.evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 48, behavior: 'instant' }));

/** Tombol hero muncul paling akhir; opacity ada di pembungkusnya, bukan di tautannya. */
const heroButton = (page: Page) => page.getByRole('link', { name: 'Masuk ke Kinara' }).first().locator('..');

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });

test.use({ storageState: { cookies: [], origins: [] } });
test.use({ video: { mode: 'on', size: { width: 1280, height: 720 } } });

test.describe('halaman depan desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('gerak hero, benang, tampilan, bukti, dan laporan', async ({ page }) => {
    test.setTimeout(120_000);

    await test.step('hero naik per baris', async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1, name: /Kerja setiap hari/ })).toBeVisible();
      await wait(350);
      await shot(page, 'landing-01-hero-bergerak');
      await expect(heroButton(page)).toHaveCSS('opacity', '1');
      await wait(400);
      await shot(page, 'landing-02-hero');
    });

    await test.step('benang ditarik dari aktivitas ke IKU', async () => {
      const title = heading(page, 'Setiap aktivitas punya sasaran yang jelas.');
      await jumpTo(title);
      await wait(900);
      await shot(page, 'landing-03-benang-bergerak');
      await wait(2_200);
      await shot(page, 'landing-04-benang');

      await page.getByRole('button', { name: /Mendampingi metadata dinas/ }).click();
      await wait(300);
      await shot(page, 'landing-05-benang-ganti-bergerak');
      await expect(page.getByRole('status').filter({ hasText: 'Dinas dibina menyusun metadata' })).toBeVisible();
      await wait(1_000);
      await shot(page, 'landing-06-benang-ganti');
    });

    await test.step('tampilan berganti', async () => {
      await jumpTo(heading(page, 'Pekerjaan yang sama, dilihat sesuai kebutuhan.'));
      await wait(1_400);
      const kanban = page.getByRole('button', { name: 'Kanban', exact: true });
      await kanban.click();
      await expect(kanban).toHaveAttribute('aria-pressed', 'true');
      await wait(900);
      await shot(page, 'landing-07-kanban');
    });

    await test.step('bukti sampai KIPAPP', async () => {
      const send = page.getByRole('button', { name: 'Kirim bukti' });
      await jumpTo(heading(page, 'Isi sekali di Kinara, sampai ke KIPAPP.'));
      await wait(1_200);
      await send.click();
      await wait(250);
      await shot(page, 'landing-08-bukti-bergerak');
      await page.getByRole('button', { name: 'Setujui sebagai ketua' }).click();
      await wait(900);
      await shot(page, 'landing-09-bukti');
    });

    await test.step('laporan bulanan tercetak', async () => {
      await jumpTo(heading(page, 'Akhir bulan, laporannya sudah jadi.'));
      await wait(700);
      await shot(page, 'landing-10-laporan-bergerak');
      await wait(1_800);
      await shot(page, 'landing-11-laporan');
    });

    await test.step('penutup', async () => {
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
      await expect(page.getByText('Banyak benang, satu hasil kerja.')).toHaveCSS('opacity', '1');
      await wait(400);
      await shot(page, 'landing-12-penutup');
    });
  });

  test('gerak dikurangi: konten tetap tampil', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(heroButton(page)).toHaveCSS('opacity', '1');
    await jumpTo(heading(page, 'Setiap aktivitas punya sasaran yang jelas.'));
    await wait(1_200);
    await shot(page, 'landing-13-gerak-dikurangi');
  });
});

test.describe('halaman depan ponsel 390px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('hero dan daftar aktivitas', async ({ page }) => {
    await page.goto('/');
    await expect(heroButton(page)).toHaveCSS('opacity', '1');
    await wait(400);
    await shot(page, 'landing-14-ponsel-hero');
    await jumpTo(heading(page, 'Setiap aktivitas punya sasaran yang jelas.'));
    await wait(1_600);
    await shot(page, 'landing-15-ponsel-aktivitas');
  });
});

// SEMENTARA (dihapus sebelum PR siap): cetak gambar dan video ke log CI dalam base64
// supaya bisa diambil tanpa mengunduh artefak.
test.afterAll(() => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
  const picked = [
    ...files(OUT_DIR).filter((file) => /landing-.*\.png$/.test(file)),
    ...files('test-results/artifacts').filter((file) => /motion-recording-landing-.*\.webm$/.test(file) && statSync(file).size < 6_000_000),
  ];
  for (const file of picked) {
    console.log(`BEGIN-B64 ${file}`);
    console.log(readFileSync(file).toString('base64').replace(/.{1,76}/g, '$&\n').trimEnd());
    console.log(`END-B64 ${file}`);
  }
});
