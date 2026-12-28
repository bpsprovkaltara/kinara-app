/**
 * Ruang halaman daftar: ringkasan angka tidak mendorong tabel ke bawah, dan teks
 * panjang di sel tidak mendorong kolom kanan keluar layar.
 *
 * Data dari seed demo (fiktif). Sebagian nama diganti nama sangat panjang lewat
 * respons yang dicegat, tanpa mengubah database. Tangkapan layar disimpan di
 * `test-results/ui-screenshots/` (artefak CI `ui-screenshots`).
 */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath, submitLogin } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';
const TAMBAHAN =
  ' dalam rangka penyusunan publikasi Provinsi Kalimantan Utara Dalam Angka dan diseminasi hasil kepada pemerintah daerah (demo)';

const LAYAR = [
  { nama: 'laptop', viewport: { width: 1280, height: 800 } },
  { nama: 'ponsel', viewport: { width: 390, height: 844 } },
];

/** Halaman daftar milik Kepala; `/task` diuji terpisah karena memakai akun pegawai. */
const HALAMAN = [
  { nama: 'ringkasan', path: '/dashboard' },
  { nama: 'capaian', path: '/capaian' },
  { nama: 'iku', path: '/iku' },
  { nama: 'rk-ketua', path: '/rk-ketua' },
  { nama: 'rk-anggota', path: '/rk-anggota' },
  { nama: 'kegiatan', path: '/kegiatan' },
  { nama: 'proyek', path: '/proyek' },
  { nama: 'tim', path: '/tim' },
  { nama: 'pegawai', path: '/pegawai' },
  { nama: 'bahan', path: '/bahan' },
];

type Baris = Record<string, unknown>;

/** Panjangkan nama di setiap baris genap, termasuk induknya (IKU, proyek, kegiatan). */
function panjangkan(value: unknown, aktif: boolean): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => panjangkan(item, aktif || i % 2 === 0));
    return;
  }
  if (!value || typeof value !== 'object') return;
  const row = value as Baris;
  if (aktif && typeof row.code === 'string' && typeof row.name === 'string') row.name += TAMBAHAN;
  if (aktif && typeof row.judul === 'string') row.judul += TAMBAHAN;
  Object.values(row).forEach((child) => panjangkan(child, aktif));
}

async function namaPanjang(page: Page) {
  await page.route(
    /\/api\/v1\/(iku|rk-ketua|rk-anggota|kegiatan|proyek|aktivitas|bahan|dashboard\/metrics)(\/[0-9a-f-]+(\/(rk-anggota|bahan))?)?(\?|$)/,
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      const response = await route.fetch();
      const body = await response.json();
      panjangkan(body.data, false);
      return route.fulfill({ response, json: body });
    },
  );
}

/** Lebar isi tabel yang tersembunyi di kanan, terbesar dari semua tabel di halaman. */
const lebarTersembunyi = (page: Page) =>
  page.locator('[data-slot="table-container"], .overflow-x-auto').evaluateAll((els) =>
    Math.max(0, ...els.map((el) => el.scrollWidth - el.clientWidth)));

async function ukur(page: Page, nama: string, layar: string) {
  const top = Math.round((await page.getByRole('table').first().boundingBox())!.y);
  const tersembunyi = await lebarTersembunyi(page);
  console.log(`TATA-LETAK ${layar} ${nama} tabel-mulai=${top} tersembunyi-kanan=${tersembunyi}`);
  await page.screenshot({ path: `${OUT_DIR}/tata-${layar}-${nama}.png`, animations: 'disabled', caret: 'hide' });
  return { top, tersembunyi };
}

for (const layar of LAYAR) {
  test.describe(`halaman daftar di ${layar.nama}`, () => {
    test.use({ viewport: layar.viewport });

    test.describe('kepala', () => {
      test.use({ storageState: storageStatePath('kepala') });

      for (const halaman of HALAMAN) {
        test(`${halaman.nama}`, async ({ page }) => {
          await namaPanjang(page);
          await page.goto(halaman.path);
          await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 25_000 });
          const hasil = await ukur(page, halaman.nama, layar.nama);
          expect(hasil.top).toBeGreaterThan(0);
        });
      }

      test('rencana-kinerja', async ({ page }) => {
        await page.goto('/rencana-kinerja');
        await expect(page.locator('main').getByText(/RK Ketua$/).first()).toBeVisible({ timeout: 25_000 });
        await page.screenshot({ path: `${OUT_DIR}/tata-${layar.nama}-rencana-kinerja.png`, animations: 'disabled' });
      });

      test('detail proyek', async ({ page }) => {
        const list = await page.request.get('/api/v1/proyek?limit=1');
        const [proyek] = (await list.json()).data as { id: string }[];
        await namaPanjang(page);
        await page.goto(`/proyek/${proyek.id}`);
        for (const tab of ['Anggota Proyek', 'RK Anggota', 'Kegiatan', 'Bahan']) {
          await page.getByRole('tab', { name: tab }).click();
          await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 25_000 });
          const hasil = await ukur(page, `proyek-${tab.toLowerCase().replace(' ', '-')}`, layar.nama);
          expect(hasil.top).toBeGreaterThan(0);
        }
      });

      test('kelola anggota tim', async ({ page }) => {
        await page.goto('/tim');
        await page.locator('button[title="Kelola Anggota"]').first().click();
        const dialog = page.getByRole('dialog').filter({ hasText: 'Kelola Anggota Tim' });
        await expect(dialog.locator('tbody tr').first()).toBeVisible({ timeout: 25_000 });
        const hidden = await dialog.locator('[data-slot="table-container"]').first()
          .evaluate((el) => el.scrollWidth - el.clientWidth);
        console.log(`TATA-LETAK ${layar.nama} kelola-anggota tersembunyi-kanan=${hidden}`);
        await page.screenshot({ path: `${OUT_DIR}/tata-${layar.nama}-kelola-anggota.png`, animations: 'disabled' });
      });
    });

    test('aktivitas saya', async ({ page }) => {
      await namaPanjang(page);
      await submitLogin(page, 'anggota1@kinara.dev', 'anggota1');
      await page.waitForURL((url) => url.pathname === '/task');
      await expect(page.getByRole('row').nth(2)).toBeVisible({ timeout: 25_000 });
      const hasil = await ukur(page, 'aktivitas-saya', layar.nama);
      expect(hasil.top).toBeGreaterThan(0);
    });
  });
}
