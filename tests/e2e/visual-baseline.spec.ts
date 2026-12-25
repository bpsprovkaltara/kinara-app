/**
 * Baseline tangkapan layar halaman acuan (issue #60, Tahap 1 Tailwind 4 —
 * epic #59). Rekaman pertama dari kode SEBELUM migrasi tampilan jadi baseline
 * bagi tiket berikutnya (#61); tiket ini sendiri tidak mengubah tampilan.
 *
 * TIDAK ikut `bun run test:e2e` (rutin/CI): spec ini hanya di-match oleh
 * project Playwright `visual-baseline` (lihat playwright.config.ts), yang
 * sengaja tidak disertakan di `test:e2e`. Jalankan sengaja via:
 *
 *     bun run test:e2e:baseline
 *
 * Determinisme (menjalankan dua kali pada kode yang sama => 0 diff):
 * - Akun uji fiktif `kepala@test.local` (TESTING.md §4, project `setup` yang
 *   login lewat form dan menyimpan storageState — lihat tests/e2e/roles.ts).
 * - Data seed tetap: `scripts/e2e-server.sh` menjalankan ulang `db:seed`
 *   (idempoten) di DB E2E setiap run sebelum Playwright membuka browser.
 * - Animasi dinonaktifkan: default Playwright untuk `toHaveScreenshot` adalah
 *   `animations: 'disabled'` (CSS transition/animation dipotong) dan
 *   `caret: 'hide'`, jadi tidak diset ulang di sini.
 * - Jam dibekukan via `page.clock.install()` sebagai jaring pengaman: halaman
 *   acuan saat ini tidak menampilkan waktu relatif, tapi jam adalah sumber
 *   non-determinisme klasik dan harus dikendalikan, bukan diandalkan "kebetulan
 *   aman" (TESTING.md: tanpa sleep tetap, tunggu state eksplisit).
 * - Tidak ada `waitForTimeout`/sleep tetap: setiap capture menunggu elemen
 *   nyata halaman itu terlihat dulu (`playwright/no-wait-for-timeout`,
 *   `playwright/no-networkidle` — lint eslint.config.mjs menegakkan ini).
 *
 * Ambang selisih "sama": `VISUAL_DIFF_MAX_PIXEL_RATIO` di
 * ./visual-baseline.constants.ts (dipakai sebagai `maxDiffPixelRatio`).
 *
 * Artefak: snapshot disimpan di `test-results/visual-baseline/` lewat
 * `snapshotPathTemplate` di playwright.config.ts — direktori itu sudah
 * di-gitignore (`.gitignore` -> `/test-results/`), jadi baseline TIDAK
 * masuk git, sesuai acceptance criteria #60.
 *
 * Delapan halaman acuan (acceptance criteria #60, rute nyata dari
 * src/app/(dashboard)/ dan src/presentation/components/):
 *   1. login            -> /login (form, tanpa sesi)
 *   2. dashboard        -> /dashboard (kepala)
 *   3. daftar tim       -> /tim
 *   4. detail tim       -> /tim, dialog "Kelola Anggota Tim"
 *      (tim-manage-members-dialog.tsx; kinara tidak punya rute /tim/[id]
 *      terpisah, detail tim disajikan sebagai dialog dari daftar)
 *   5. daftar pegawai   -> /pegawai
 *   6. rencana kinerja  -> /rencana-kinerja
 *   7. satu formulir    -> /tim, dialog "Buat Tim Baru"
 *      (tim-create-dialog.tsx; bukan dialog tambah pegawai — tombolnya
 *      tersembunyi saat MENARA_READ_ONLY=true di env E2E)
 *   8. satu dialog      -> /tim, dialog konfirmasi "Hapus Tim"
 *      (tim-delete-dialog.tsx)
 *
 * Setiap capture diambil pada lebar desktop dan lebar 390px (acceptance
 * criteria #60).
 */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';
import { VISUAL_DIFF_MAX_PIXEL_RATIO } from './visual-baseline.constants';

const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };

const SNAPSHOT_OPTIONS = {
  fullPage: true,
  maxDiffPixelRatio: VISUAL_DIFF_MAX_PIXEL_RATIO,
} as const;

// Pengecualian terdokumentasi untuk migrasi Tailwind 4 (issue #61, acceptance
// criteria "selisih dicatat satu per satu beserta keputusannya"): halaman
// daftar pegawai punya 6+ baris tabel, jadi pergeseran sub-piksel tinggi baris
// antar-run (font rendering Chromium, bukan perubahan layout/warna nyata —
// diverifikasi manual: baris 1 identik, baris berikutnya hanya "ghosting"
// teks beberapa piksel, bukan beda posisi/warna/elemen) terakumulasi melewati
// ambang global 1%. Diukur gerbang browser: 2% desktop, 3% mobile-390.
// Halaman acuan lain (tim-list, dialog) tetap di bawah ambang global karena
// baris tabelnya lebih sedikit. Keputusan: naikkan ambang KHUSUS tes ini ke
// 4% (longgar dari ukuran terukur, tetap jauh di bawah ambang yang akan
// menangkap pergeseran layout/warna nyata), bukan melonggarkan ambang global.
const PEGAWAI_LIST_SNAPSHOT_OPTIONS = {
  fullPage: true,
  maxDiffPixelRatio: 0.04,
} as const;

// Jam dibekukan ke tanggal tetap: lihat catatan determinisme di atas berkas ini.
const FROZEN_NOW = new Date('2026-01-01T00:00:00.000Z');

async function freezeClock(page: Page): Promise<void> {
  await page.clock.install({ time: FROZEN_NOW });
}

for (const viewport of [
  { key: 'desktop', ...DESKTOP_VIEWPORT },
  { key: 'mobile-390', ...MOBILE_VIEWPORT },
]) {
  test.describe(`halaman acuan @ ${viewport.key}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('1. login', async ({ page }) => {
      await freezeClock(page);
      await page.goto('/login');
      await expect(page.getByRole('button', { name: 'Masuk' })).toBeVisible();
      await expect(page).toHaveScreenshot(`login-${viewport.key}.png`, SNAPSHOT_OPTIONS);
    });

    test.describe('terautentikasi (kepala)', () => {
      test.use({ storageState: storageStatePath('kepala') });

      test('2. dashboard', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/dashboard');
        await expect(page.getByText('Indikator Kinerja Individu JPT').first()).toBeVisible();
        await expect(page).toHaveScreenshot(`dashboard-${viewport.key}.png`, SNAPSHOT_OPTIONS);
      });

      test('3. daftar tim', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/tim');
        await expect(page.getByText('Nama Tim').first()).toBeVisible();
        await expect(page.locator('table tbody tr').first()).toBeVisible();
        await expect(page).toHaveScreenshot(`tim-list-${viewport.key}.png`, SNAPSHOT_OPTIONS);
      });

      test('4. detail tim (dialog kelola anggota)', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/tim');
        await page.locator('button[title="Kelola Anggota"]').first().click();
        await expect(page.getByText('Kelola Anggota Tim').first()).toBeVisible();
        await expect(page).toHaveScreenshot(`tim-detail-${viewport.key}.png`, SNAPSHOT_OPTIONS);
      });

      test('5. daftar pegawai', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/pegawai');
        await expect(page.getByText('NIP').first()).toBeVisible();
        await expect(page.locator('table tbody tr').first()).toBeVisible();
        await expect(page).toHaveScreenshot(`pegawai-list-${viewport.key}.png`, PEGAWAI_LIST_SNAPSHOT_OPTIONS);
      });

      test('6. rencana kinerja', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/rencana-kinerja');
        // Dipersempit ke <main>: label "RK Ketua" juga muncul di tautan sidebar,
        // yang tersembunyi di lebar mobile (off-canvas) sehingga .first() tanpa
        // scope bisa menangkap elemen tersembunyi itu dan gagal toBeVisible().
        await expect(page.locator('main').getByText('RK Ketua', { exact: true }).first()).toBeVisible();
        await expect(page).toHaveScreenshot(`rencana-kinerja-${viewport.key}.png`, SNAPSHOT_OPTIONS);
      });

      test('7. satu formulir (dialog tambah tim)', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/tim');
        await expect(page.getByText('Nama Tim').first()).toBeVisible();
        // Bukan dialog tambah pegawai: tombolnya tersembunyi saat
        // MENARA_READ_ONLY=true (env E2E), karena create Pegawai lokal
        // ditolak dalam mode itu (AGENTS.md). Dialog tambah tim tidak
        // terpengaruh mode itu, jadi representatif untuk halaman acuan ini.
        await page.getByRole('button', { name: 'Tambah Tim' }).click();
        await expect(page.getByText('Buat Tim Baru').first()).toBeVisible();
        await expect(page).toHaveScreenshot(`tim-form-${viewport.key}.png`, SNAPSHOT_OPTIONS);
      });

      test('8. satu dialog (konfirmasi hapus tim)', async ({ page }) => {
        await freezeClock(page);
        await page.goto('/tim');
        await page.locator('button[class*="hover:bg-red-50"]').first().click();
        await expect(page.getByText('Hapus Tim').first()).toBeVisible();
        await expect(page).toHaveScreenshot(`tim-delete-dialog-${viewport.key}.png`, SNAPSHOT_OPTIONS);
      });
    });
  });
}
