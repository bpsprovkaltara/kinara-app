/**
 * Form Kegiatan (tambah dan edit, di /kegiatan dan detail proyek) di Chromium
 * dengan data demo seed; semua nama fiktif. Satu RK Anggota diberi nama yang
 * sangat panjang lewat respons yang dicegat, tanpa mengubah database.
 * Tangkapan layar disimpan di `test-results/ui-screenshots/` (artefak CI `ui-screenshots`).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';
const RK_PANJANG =
  'Terlaksananya pengumpulan, pengolahan, dan diseminasi statistik produksi tanaman pangan, hortikultura, dan perkebunan triwulanan di seluruh kabupaten/kota se-Kalimantan Utara (demo)';

test.use({ storageState: storageStatePath('kepala'), timezoneId: 'Asia/Makassar', locale: 'id-ID' });

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${OUT_DIR}/kegiatan-${name}.png`, animations: 'disabled', caret: 'hide' });

const form = (page: Page, name: 'Tambah Kegiatan' | 'Edit Kegiatan') => page.getByRole('dialog', { name });

type BarisRk = { rkAnggotaId: string; rkAnggota: { code: string; name: string }; aktivitasCount: number };

/** Beri nama yang panjang pada RK Anggota pertama yang dipakai aktivitas kegiatan. */
async function rkPanjang(page: Page) {
  await page.route(/\/api\/v1\/kegiatan\/[^/]+\/rk-anggota$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    (body.data as BarisRk[]).find((row) => row.aktivitasCount > 0)!.rkAnggota.name = RK_PANJANG;
    await route.fulfill({ response, json: body });
  });
}

async function bukaTambah(page: Page) {
  await page.goto('/kegiatan');
  await page.getByRole('button', { name: 'Tambah Kegiatan', exact: true }).first().click();
  const dialog = form(page, 'Tambah Kegiatan');
  await dialog.getByRole('combobox', { name: 'Proyek' }).click();
  await page.getByRole('option').first().click();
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
      // Tombol lepas ikut terlihat tanpa menggeser tabel ke samping.
      await expect(dialog.getByRole('button', { name: /^Lepas bahan / }).first()).toBeInViewport({ ratio: 1 });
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

/** Lebar drawer, setelah animasi masuknya selesai. */
async function lebar(page: Page, dialog: Locator) {
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  return Math.round((await dialog.boundingBox())!.width);
}

/** Tidak ada isian yang keluar dari sisi drawer. */
async function expectTanpaLuapan(dialog: Locator) {
  const keluar = await dialog.evaluate((el) => {
    const batas = el.getBoundingClientRect();
    return [...el.querySelectorAll('*')]
      .filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 1 && (r.right > batas.right + 1 || r.left < batas.left - 1);
      })
      .map((n) => n.outerHTML.slice(0, 120));
  });
  expect(keluar).toEqual([]);
}

for (const { nama, viewport, drawer } of [
  { ...layar[0], drawer: 576 },
  { ...layar[1], drawer: 390 },
]) {
  test.describe(`drawer form Kegiatan, ${nama}`, () => {
    test.use({ viewport });

    test('keempat form selebar standar dan nama RK panjang tetap di dalam', async ({ page }) => {
      for (const buka of [bukaTambah, bukaEdit, bukaTambahProyek, bukaEditProyek]) {
        const dialog = await buka(page);
        expect(await lebar(page, dialog)).toBe(drawer);
        await expectTanpaLuapan(dialog);
      }
    });

    test('klik di luar dan Esc bertanya sebelum isian dibuang', async ({ page }) => {
      const dialog = await bukaTambahProyek(page);
      const tanya = page.getByRole('dialog', { name: 'Buang isian?' });
      await page.keyboard.press('Escape');
      await expect(tanya).toBeVisible();
      await shot(page, `${nama}-6-buang-isian`);
      await tanya.getByRole('button', { name: 'Lanjut mengisi' }).click();
      await expect(tanya).toBeHidden();
      await expect(dialog.getByPlaceholder('Nama kegiatan')).toHaveValue('Supervisi Lapangan (demo)');

      await dialog.getByRole('button', { name: 'Batal' }).click();
      await tanya.getByRole('button', { name: 'Buang' }).click();
      await expect(tanya).toBeHidden();
      await expect(dialog).toBeHidden();
    });
  });
}

test('klik di luar drawer bertanya bila ada isian, langsung menutup bila tidak', async ({ page }) => {
  await page.setViewportSize(layar[0].viewport);
  await bukaTambahProyek(page);
  await page.mouse.click(100, 400);
  const tanya = page.getByRole('dialog', { name: 'Buang isian?' });
  await tanya.getByRole('button', { name: 'Buang' }).click();
  await expect(form(page, 'Tambah Kegiatan')).toBeHidden();

  await page.getByRole('button', { name: /^Edit kegiatan / }).first().click();
  await expect(form(page, 'Edit Kegiatan')).toBeVisible();
  await page.mouse.click(100, 400);
  await expect(form(page, 'Edit Kegiatan')).toBeHidden();
  await expect(tanya).toBeHidden();
});

test('Metode yang diedit di detail proyek tersimpan di server', async ({ page }) => {
  const dialog = await bukaEditProyek(page);
  const metode = dialog.getByLabel('Metode');
  const semula = await metode.inputValue();
  const simpan = page.waitForResponse((r) => r.request().method() === 'PATCH' && /\/api\/v1\/kegiatan\//.test(r.url()));
  await metode.fill('Wawancara tatap muka (uji)');
  await dialog.getByRole('button', { name: 'Simpan' }).click();
  const url = (await simpan).url();
  await expect(dialog).toBeHidden();

  const lagi = await bukaEditProyek(page);
  await expect(lagi.getByLabel('Metode')).toHaveValue('Wawancara tatap muka (uji)');
  // Kembalikan data demo untuk spec lain.
  expect((await page.request.patch(url, { data: { metode: semula } })).status()).toBe(200);
});

test('edit menampilkan RK Anggota yang sama dengan aktivitas kegiatan, dan memberi tahu bila kosong', async ({ page }) => {
  await page.setViewportSize(layar[0].viewport);
  await page.goto('/kegiatan');
  const diminta = page.waitForRequest((r) => /\/api\/v1\/kegiatan\/[^/]+\/rk-anggota$/.test(r.url()));
  await page.getByRole('button', { name: 'Edit kegiatan', exact: true }).first().click();
  const kegiatanId = (await diminta).url().split('/').at(-2)!;
  const daftar = form(page, 'Edit Kegiatan').getByRole('region', { name: 'RK Anggota' });
  await expect(daftar.getByRole('listitem').first()).toBeVisible();

  // Sumber kebenaran: aktivitas kegiatan itu sendiri.
  const res = await page.request.get(`/api/v1/aktivitas?kegiatanId=${kegiatanId}&limit=100`);
  const aktivitas = (await res.json()).data as { rkAnggota: { rkAnggota: { code: string } } }[];
  const kode = [...new Set(aktivitas.map((a) => a.rkAnggota.rkAnggota.code))].sort();
  const tampil = await daftar.getByRole('listitem').allInnerTexts();
  expect(tampil.map((teks) => teks.split(' — ')[0].trim()).sort()).toEqual(kode);

  await page.route(/\/api\/v1\/kegiatan\/[^/]+\/rk-anggota$/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const row of body.data as BarisRk[]) row.aktivitasCount = 0;
    await route.fulfill({ response, json: body });
  });
  await page.reload();
  await page.getByRole('button', { name: 'Edit kegiatan', exact: true }).first().click();
  await expect(daftar.getByText(/^Belum ada\./)).toBeVisible();
  await shot(page, 'laptop-7-rk-kosong');
});
