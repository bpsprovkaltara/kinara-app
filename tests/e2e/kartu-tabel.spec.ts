/**
 * Ruang halaman daftar: ringkasan angka tidak mendorong tabel ke bawah, dan teks
 * panjang di sel tidak mendorong kolom kanan keluar layar.
 *
 * Data dari seed demo (fiktif). Sebagian nama diganti nama sangat panjang lewat
 * respons yang dicegat, tanpa mengubah database. Tangkapan layar disimpan di
 * `test-results/ui-screenshots/` (artefak CI `ui-screenshots`).
 */
import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yViolations } from './accessibility';
import { storageStatePath, submitLogin } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';
const TAMBAHAN =
  ' dalam rangka penyusunan publikasi Provinsi Kalimantan Utara Dalam Angka dan diseminasi hasil kepada pemerintah daerah (demo)';

const LAYAR = [
  // Tabel daftar harus mulai di separuh atas layar laptop; di ponsel filter bertumpuk di atasnya.
  { nama: 'laptop', viewport: { width: 1280, height: 800 }, batasAtas: 400 },
  { nama: 'ponsel', viewport: { width: 390, height: 844 }, batasAtas: 844 },
];

/** Dasbor: tabelnya memang di bawah bagian lain, jadi hanya lebarnya yang diperiksa. */
const DASBOR = [
  { nama: 'ringkasan', path: '/dashboard' },
  { nama: 'capaian', path: '/capaian' },
];

/** Halaman daftar milik Kepala; `/task` diuji terpisah karena memakai akun pegawai. */
const DAFTAR = [
  { nama: 'rk-ketua', path: '/rk-ketua' },
  { nama: 'rk-anggota', path: '/rk-anggota' },
  { nama: 'kegiatan', path: '/kegiatan' },
  { nama: 'proyek', path: '/proyek' },
  { nama: 'tim', path: '/tim' },
  { nama: 'pegawai', path: '/pegawai' },
];

/** Isinya per satker, dan data demo milik satker akun demo, bukan satker akun uji. */
const DAFTAR_SATKER = [
  { nama: 'iku', path: '/iku' },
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
  // Saklar Kirim mati di server uji, jadi status kirim terlebar diisi di sini: lencana, tombol, dan peringatan bukti.
  if (aktif && typeof row.statusTautan === 'string') {
    row.kipappDelivery = {
      eligible: true, ineligibilityReason: null, status: 'perlu_kirim_ulang', siapKirim: true, bisaDitandai: true,
      isian: { capaian: null, progres: 100, masukCapaianSkp: false }, hasLocalOnlyEvidence: true, hasUncheckedEvidence: true,
      dikirimDinilai: false, triwulan: [],
    };
  }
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
    Math.max(0, ...els.filter((el) => el.querySelector('table')).map((el) => el.scrollWidth - el.clientWidth)));

/** Akun demo dari seed (README); sandinya hanya berlaku di database uji. */
async function masukDemo(page: Page, email: string, sandi: string) {
  await submitLogin(page, email, sandi);
  await page.waitForURL((url) => url.pathname !== '/login');
}

const shot = (page: Page, nama: string) =>
  page.screenshot({ path: `${OUT_DIR}/tata-${nama}.png`, animations: 'disabled', caret: 'hide' });

/** Tidak ada kolom yang tersembunyi di kanan; mengembalikan posisi atas tabel pertama. */
async function periksaTabel(page: Page, nama: string) {
  const top = Math.round((await page.getByRole('table').first().boundingBox())!.y);
  const tersembunyi = await lebarTersembunyi(page);
  console.log(`TATA-LETAK ${nama} tabel-mulai=${top} tersembunyi-kanan=${tersembunyi}`);
  await shot(page, nama);
  if (nama.startsWith('ponsel-')) {
    await page.getByRole('row').nth(1).evaluate((row) => row.scrollIntoView({ block: 'start' }));
    await shot(page, `${nama}-baris`);
  }
  // Toleransi 1px untuk pembulatan lebar kolom.
  expect(tersembunyi, `kolom tersembunyi di ${nama}`).toBeLessThanOrEqual(1);
  return top;
}

for (const layar of LAYAR) {
  test.describe(`halaman daftar di ${layar.nama}`, () => {
    test.use({ viewport: layar.viewport });

    test.describe('kepala', () => {
      test.use({ storageState: storageStatePath('kepala') });

      for (const halaman of DASBOR) {
        test(halaman.nama, async ({ page }) => {
          await namaPanjang(page);
          await page.goto(halaman.path);
          await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 25_000 });
          await periksaTabel(page, `${layar.nama}-${halaman.nama}`);
        });
      }

      for (const halaman of DAFTAR) {
        test(halaman.nama, async ({ page }) => {
          await namaPanjang(page);
          await page.goto(halaman.path);
          await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 25_000 });
          const top = await periksaTabel(page, `${layar.nama}-${halaman.nama}`);
          expect(top).toBeLessThanOrEqual(layar.batasAtas);
        });
      }

      test('rencana-kinerja', async ({ page }) => {
        await page.goto('/rencana-kinerja');
        await expect(page.getByRole('region', { name: 'Ringkasan rencana kinerja' })).toBeVisible({ timeout: 25_000 });
        await shot(page, `${layar.nama}-rencana-kinerja`);
      });

      test('detail pegawai', async ({ page }) => {
        const list = await page.request.get('/api/v1/pegawai?limit=1');
        const [pegawai] = (await list.json()).data as { id: string }[];
        await page.goto(`/pegawai/${pegawai.id}`);
        await expect(page.getByText('Masa Kerja').first()).toBeVisible({ timeout: 25_000 });
        await shot(page, `${layar.nama}-detail-pegawai`);
      });

      test('laporan bulanan', async ({ page }) => {
        const laporan = {
          id: '41111111-1111-4111-8111-111111111111', scope: 'TIM', tahun: 2026, bulan: 11, status: 'FINAL',
          judul: `Laporan Tim Statistik Sosial November 2026${TAMBAHAN}`, totalAktivitas: 48, aktivitasSelesai: 16,
          persenPenyelesaian: 33.3, totalProyek: 8, generatedAt: '2026-12-01T01:00:00.000Z',
          snapshot: { ringkasan: { breakdownStatus: { DONE: 16, IN_PROGRESS: 20, TODO: 12 } } },
        };
        await page.route(/\/api\/v1\/laporan-bulanan(\?|$)/, (route) =>
          route.fulfill({ json: { success: true, data: [laporan, { ...laporan, id: 'lain', judul: 'Laporan Tim Statistik Produksi' }], total: 2 } }));
        await page.route(`**/api/v1/laporan-bulanan/${laporan.id}`, (route) =>
          route.fulfill({ json: { success: true, data: laporan } }));
        await page.goto('/laporan-bulanan');
        await expect(page.getByRole('heading', { name: /Laporan Tim Statistik Sosial/ })).toBeVisible({ timeout: 25_000 });
        await shot(page, `${layar.nama}-laporan-bulanan`);
        await page.goto(`/laporan-bulanan/${laporan.id}`);
        await expect(page.getByRole('region', { name: 'Ringkasan laporan' })).toBeVisible({ timeout: 25_000 });
        await shot(page, `${layar.nama}-detail-laporan`);
      });

      test('kelola anggota tim', async ({ page }) => {
        await page.goto('/tim');
        await page.locator('button[title="Kelola Anggota"]').first().click();
        const dialog = page.getByRole('dialog').filter({ hasText: 'Kelola Anggota Tim' });
        await expect(dialog.locator('tbody tr').first()).toBeVisible({ timeout: 25_000 });
        await periksaTabel(page, `${layar.nama}-kelola-anggota`);
      });

      test('nama yang terpotong terbuka penuh dengan papan ketik', async ({ page }) => {
        await namaPanjang(page);
        await page.goto('/kegiatan');
        const baris = page.getByRole('row').filter({ hasText: TAMBAHAN.trim() }).first();
        const buka = baris.getByRole('button', { name: 'Selengkapnya' }).first();
        await expect(buka).toBeVisible({ timeout: 25_000 });
        const tinggi = (await baris.boundingBox())!.height;
        await buka.focus();
        await page.keyboard.press('Enter');
        const tutup = baris.getByRole('button', { name: 'Ringkas' });
        await expect(tutup).toBeFocused();
        expect((await baris.boundingBox())!.height).toBeGreaterThan(tinggi);
        await expectNoSeriousA11yViolations(page);
        await tutup.press('Enter');
        await expect(tutup).toHaveCount(0);
      });
    });

    for (const halaman of DAFTAR_SATKER) {
      test(halaman.nama, async ({ page }) => {
        await masukDemo(page, 'admin@kinara.dev', 'admin123');
        await namaPanjang(page);
        await page.goto(halaman.path);
        await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 25_000 });
        const top = await periksaTabel(page, `${layar.nama}-${halaman.nama}`);
        expect(top).toBeLessThanOrEqual(layar.batasAtas);
      });
    }

    test('detail proyek', async ({ page }) => {
      await masukDemo(page, 'admin@kinara.dev', 'admin123');
      const list = await page.request.get('/api/v1/proyek?limit=1');
      const [proyek] = (await list.json()).data as { id: string }[];
      await namaPanjang(page);
      await page.goto(`/proyek/${proyek.id}`);
      for (const tab of ['RK Anggota', 'Kegiatan', 'Bahan']) {
        await page.getByRole('tab', { name: tab }).click();
        await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 25_000 });
        await periksaTabel(page, `${layar.nama}-proyek-${tab.toLowerCase().replace(' ', '-')}`);
      }
      // Rincian kegiatan memuat tabel aktivitas di dalam baris tabel.
      await page.getByRole('tab', { name: 'Kegiatan' }).click();
      await page.getByRole('button', { name: /^Rincian kegiatan / }).first().click();
      await expect(page.getByText(/^RK Anggota Ditugaskan/)).toBeVisible();
      await periksaTabel(page, `${layar.nama}-proyek-rincian-kegiatan`);
    });

    test.describe('dengan tombol Kirim', () => {
      // Server uji tidak punya ID ekstensi, jadi peramban laptop tidak ditawari Kirim; peramban ponsel tetap.
      // Tanpa ini sel status kirim yang terlebar tidak ikut diperiksa.
      test.use({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
      });

      test('aktivitas saya', async ({ page }) => {
        await namaPanjang(page);
        await masukDemo(page, 'anggota1@kinara.dev', 'anggota1');
        await page.goto('/task');
        await expect(page.getByRole('row').nth(2)).toBeVisible({ timeout: 25_000 });
        await expect(page.getByRole('button', { name: /^Kirim ulang .* ke KIPAPP$/ }).first()).toBeVisible();
        await periksaTabel(page, `${layar.nama}-aktivitas-saya`);
        await expectNoSeriousA11yViolations(page);
      });
    });
  });
}
