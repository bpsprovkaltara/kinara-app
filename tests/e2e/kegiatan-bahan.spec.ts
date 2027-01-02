/**
 * Halaman Bahan satu kegiatan (/kegiatan/[id]/bahan), dibuka dari daftar Kegiatan dan
 * dari detail proyek, di Chromium dengan data demo seed; semua nama fiktif.
 * Tangkapan layar disimpan di `test-results/ui-screenshots/` (artefak CI `ui-screenshots`).
 */
import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yViolations } from './accessibility';
import { storageStatePath } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';

test.use({ storageState: storageStatePath('kepala'), timezoneId: 'Asia/Makassar', locale: 'id-ID' });

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${OUT_DIR}/bahan-${name}.png`, animations: 'disabled', caret: 'hide' });

const tautanBahan = (page: Page) => page.getByRole('link', { name: /^Bahan kegiatan / }).first();
const judul = (page: Page) => page.getByRole('heading', { level: 1, name: 'Bahan Kegiatan' });
const cari = (page: Page) => page.getByPlaceholder('Cari kegiatan...');

async function idProyek(page: Page) {
  const list = await page.request.get('/api/v1/proyek?limit=1');
  return ((await list.json()).data as { id: string }[])[0].id;
}

/** Halaman tidak bergeser ke samping. */
async function expectMuat(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

for (const { nama, viewport } of [
  { nama: 'laptop', viewport: { width: 1366, height: 768 } },
  { nama: 'ponsel', viewport: { width: 390, height: 844 } },
]) {
  test.describe(`halaman Bahan kegiatan, ${nama}`, () => {
    test.use({ viewport });

    test('dari daftar Kegiatan', async ({ page }) => {
      await page.goto('/kegiatan');
      // Terlihat tanpa menggeser tabel ke samping.
      await tautanBahan(page).scrollIntoViewIfNeeded();
      await expect(tautanBahan(page)).toBeInViewport({ ratio: 1 });
      await shot(page, `${nama}-1-daftar`);

      await tautanBahan(page).click();
      await expect(judul(page)).toBeVisible();
      await expect(page.getByRole('button', { name: /^Lepas bahan / }).first()).toBeInViewport({ ratio: 1 });
      await expectMuat(page);
      await expectNoSeriousA11yViolations(page);
      await shot(page, `${nama}-2-halaman`);
    });

    test('dari detail proyek', async ({ page }) => {
      await page.goto(`/proyek/${await idProyek(page)}?tab=kegiatan`);
      await tautanBahan(page).scrollIntoViewIfNeeded();
      await expect(tautanBahan(page)).toBeInViewport({ ratio: 1 });
      await shot(page, `${nama}-3-proyek`);

      await tautanBahan(page).click();
      await expect(judul(page)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Kembali ke Proyek' })).toBeVisible();
      await expectMuat(page);
      await shot(page, `${nama}-4-halaman-dari-proyek`);
    });
  });
}

test('melampirkan lalu melepas bahan tersimpan di server', async ({ page }) => {
  // Unit akun uji belum punya bahan di library; buat satu dan hapus lagi di akhir.
  const session = await (await page.request.get('/api/auth/session')).json();
  const dibuat = await page.request.post('/api/v1/bahan', {
    data: { unitKerjaId: session.user.pegawai.unitKerja.id, judul: 'Buku Pedoman Uji (demo)', tags: ['pedoman'], scope: 'UNIT' },
  });
  expect(dibuat.status()).toBe(201);
  const { id } = (await dibuat.json()).data as { id: string };

  try {
    await page.goto('/kegiatan');
    await tautanBahan(page).click();
    const lepas = page.getByRole('button', { name: 'Lepas bahan Buku Pedoman Uji (demo)' });
    await page.getByRole('combobox', { name: 'Lampirkan dari pustaka' }).click();
    await page.getByRole('option', { name: /^Buku Pedoman Uji/ }).click();
    await page.getByRole('button', { name: 'Lampirkan' }).click();
    await expect(lepas).toBeVisible();
    await page.reload();
    await lepas.click();
    await expect(lepas).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('button', { name: /^Lepas bahan / }).first()).toBeVisible();
    await expect(lepas).toHaveCount(0);
  } finally {
    expect((await page.request.delete(`/api/v1/bahan/${id}`)).ok()).toBe(true);
  }
});

for (const cara of ['tombol Kembali', 'riwayat peramban'] as const) {
  const kembali = async (page: Page, nama: string) => {
    await expect(judul(page)).toBeVisible();
    if (cara === 'riwayat peramban') await page.goBack();
    else await page.getByRole('link', { name: nama }).click();
  };

  test(`${cara} memulihkan cari dan filter daftar Kegiatan`, async ({ page }) => {
    await page.goto('/kegiatan');
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    const filter = page.getByRole('combobox', { name: 'Proyek' });
    await filter.click();
    await page.getByRole('option').nth(1).click();
    const proyek = await filter.textContent();
    await page.keyboard.press('Escape');
    await cari(page).fill('a');
    await cari(page).press('Enter');
    await expect(tautanBahan(page)).toHaveAttribute('href', /q=a&proyek=/);
    await tautanBahan(page).click();

    await kembali(page, 'Kembali ke Kegiatan');
    await expect(cari(page)).toHaveValue('a');
    await expect(page.getByText(`Proyek: ${proyek}`)).toBeVisible();
  });

  test(`${cara} membuka lagi tab Kegiatan di proyek`, async ({ page }) => {
    await page.goto(`/proyek/${await idProyek(page)}`);
    const tab = page.getByRole('tab', { name: 'Kegiatan' });
    await tab.click();
    await tautanBahan(page).click();

    await kembali(page, 'Kembali ke Proyek');
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  });
}
