/**
 * Form Kegiatan (tambah dan edit, di /kegiatan dan detail proyek) di Chromium
 * dengan data demo seed; semua nama fiktif. Satu RK Anggota diberi nama yang
 * sangat panjang lewat respons yang dicegat, tanpa mengubah database.
 * Tangkapan layar disimpan di `test-results/ui-screenshots/` (artefak CI `ui-screenshots`).
 */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';
const RK_PANJANG =
  'Terlaksananya pengumpulan, pengolahan, dan diseminasi statistik produksi tanaman pangan, hortikultura, dan perkebunan triwulanan di seluruh kabupaten/kota se-Kalimantan Utara (demo)';

test.use({ storageState: storageStatePath('kepala'), timezoneId: 'Asia/Makassar', locale: 'id-ID' });

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${OUT_DIR}/kegiatan-${name}.png`, animations: 'disabled', caret: 'hide' });

const form = (page: Page, name: 'Tambah Kegiatan' | 'Edit Kegiatan') => page.getByRole('dialog', { name });

/** Beri RK Anggota pertama nama yang panjang. */
async function rkPanjang(page: Page) {
  await page.route(/\/api\/v1\/rk-anggota(\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data[0].name = RK_PANJANG;
    await route.fulfill({ response, json: body });
  });
}

async function bukaTambah(page: Page) {
  await rkPanjang(page);
  await page.goto('/kegiatan');
  await page.getByRole('button', { name: 'Tambah Kegiatan', exact: true }).first().click();
  const dialog = form(page, 'Tambah Kegiatan');
  await dialog.getByRole('combobox', { name: 'Proyek' }).click();
  await page.getByRole('option').first().click();
  await dialog.getByRole('combobox').nth(1).click();
  await page.getByRole('option', { name: /Terlaksananya/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await dialog.getByPlaceholder('Nama kegiatan').fill('Pencacahan Ubinan Subround III (demo)');
  await dialog.getByPlaceholder('Deskripsi singkat').fill('Pengukuran ubinan di segmen terpilih.');
  return dialog;
}

async function bukaEdit(page: Page) {
  await rkPanjang(page);
  await page.goto('/kegiatan');
  await page.getByRole('button', { name: 'Edit kegiatan', exact: true }).first().click();
  const dialog = form(page, 'Edit Kegiatan');
  await expect(dialog.getByText(/Terlaksananya/)).toBeVisible();
  return dialog;
}

async function bukaProyek(page: Page) {
  const list = await page.request.get('/api/v1/proyek?limit=1');
  const [proyek] = (await list.json()).data as { id: string }[];
  await page.goto(`/proyek/${proyek.id}`);
  await page.getByRole('tab', { name: 'Kegiatan' }).click();
}

async function bukaTambahProyek(page: Page) {
  await bukaProyek(page);
  await page.getByRole('button', { name: 'Tambah Kegiatan', exact: true }).click();
  const dialog = form(page, 'Tambah Kegiatan');
  await dialog.getByPlaceholder('Nama kegiatan').fill('Supervisi Lapangan (demo)');
  return dialog;
}

async function bukaEditProyek(page: Page) {
  await bukaProyek(page);
  await page.getByRole('button', { name: /^Edit kegiatan / }).first().click();
  const dialog = form(page, 'Edit Kegiatan');
  await expect(dialog).toBeVisible();
  return dialog;
}

const layar = [
  { nama: 'laptop', viewport: { width: 1366, height: 768 } },
  { nama: 'ponsel', viewport: { width: 390, height: 844 } },
];

for (const { nama, viewport } of layar) {
  test.describe(`tangkapan layar form Kegiatan, ${nama}`, () => {
    test.use({ viewport });

    test('tambah di /kegiatan', async ({ page }) => {
      await expect(await bukaTambah(page)).toBeVisible();
      await shot(page, `${nama}-1-tambah`);
    });

    test('edit di /kegiatan, data dan bahan', async ({ page }) => {
      const dialog = await bukaEdit(page);
      await shot(page, `${nama}-2-edit`);
      await dialog.getByRole('tab', { name: 'Bahan' }).click();
      await expect(dialog.getByRole('table')).toBeVisible();
      await shot(page, `${nama}-3-edit-bahan`);
    });

    test('tambah di detail proyek', async ({ page }) => {
      await expect(await bukaTambahProyek(page)).toBeVisible();
      await shot(page, `${nama}-4-proyek-tambah`);
    });

    test('edit di detail proyek', async ({ page }) => {
      await expect(await bukaEditProyek(page)).toBeVisible();
      await shot(page, `${nama}-5-proyek-edit`);
    });
  });
}
