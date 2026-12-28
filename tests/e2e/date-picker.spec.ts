/**
 * Pemilih tanggal design system di semua form Kinara, di Chromium sungguhan
 * dengan data demo seed (akun ketua1 dan anggota1 @kinara.dev, semua nama fiktif). Permintaan
 * simpan dicegat, jadi data demo tidak berubah untuk spec lain. Tangkapan layar
 * disimpan di test-results/date-picker/ untuk ditinjau.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { submitLogin } from './roles';

const SHOTS = 'test-results/date-picker';

// Zona pengguna: pergeseran hari UTC akan terlihat di sini.
test.use({ timezoneId: 'Asia/Makassar', locale: 'id-ID' });

async function masuk(page: Page, akun: 'ketua1' | 'anggota1') {
  await submitLogin(page, `${akun}@kinara.dev`, akun);
  await page.waitForURL((url) => url.pathname !== '/login');
}

/** Tanggal besok menurut peramban, `yyyy-MM-dd`. */
const besok = (page: Page) =>
  page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  });

/** Cegat permintaan simpan dan kembalikan isi body yang dikirim. */
async function cegat(page: Page, method: string, path: RegExp) {
  const bodies: Record<string, unknown>[] = [];
  await page.route(path, async (route) => {
    if (route.request().method() !== method) return route.fallback();
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { success: true, data: { id: 'uji' } } });
  });
  return bodies;
}

const kalender = (page: Page) => page.locator('[data-slot="popover-content"]');

/** Buka pemilih, pastikan kalender utuh di layar dan fokus masuk ke dalamnya, lalu potret. */
async function bukaDanPotret(page: Page, trigger: Locator, nama: string) {
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click();
  const popover = kalender(page);
  await expect(popover).toBeVisible();
  await expect(popover.locator(':focus')).toHaveCount(1);
  await popover.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = (await popover.boundingBox())!;
  const layar = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(layar.width);
  expect(box.y + box.height).toBeLessThanOrEqual(layar.height);
  await page.screenshot({ path: `${SHOTS}/${nama}.png` });
}

/** Kalender form edit terbuka di bulan tanggal tersimpan: hari yang tertulis di tombol terlihat dan terpilih. */
async function diBulanTersimpan(page: Page, trigger: Locator) {
  const hari = Number((await trigger.innerText()).match(/\d{2}/)![0]);
  const terpilih = kalender(page).locator('button[data-selected-single="true"]');
  await expect(terpilih).toBeVisible();
  await expect(terpilih).toHaveText(String(hari));
}

/**
 * Pilih besok hanya dengan papan ketik. Di dalam dialog fokus awal kalender jatuh di
 * tombol bulan (jebakan fokus dialog), jadi Tab dulu sampai ke harinya.
 */
async function pilihBesokLewatPapanKetik(page: Page) {
  const hari = kalender(page).locator('button[data-day]:focus');
  await expect(async () => {
    if ((await hari.count()) === 0) await page.keyboard.press('Tab');
    expect(await hari.count()).toBe(1);
  }).toPass({ timeout: 10_000 });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
}

/** Aktivitas Saya milik anggota tim (ketua demo tidak punya aktivitas sendiri), setelah daftarnya dimuat. */
async function bukaAktivitasSaya(page: Page) {
  await masuk(page, 'anggota1');
  await page.goto('/task');
  await expect(page.getByRole('button', { name: 'Edit aktivitas' }).first()).toBeVisible({ timeout: 25_000 });
}

/** Escape menutup kalender saja; form di belakangnya tetap terbuka. */
async function tutupKalender(page: Page) {
  await page.keyboard.press('Escape');
  await expect(kalender(page)).toBeHidden();
}

async function tanpaInputBawaan(page: Page) {
  await expect(page.locator('input[type="date"], input[type="datetime-local"]')).toHaveCount(0);
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('Aktivitas Saya: tambah, dipilih dengan papan ketik', async ({ page }) => {
    const terkirim = await cegat(page, 'POST', /\/api\/v1\/aktivitas$/);
    await bukaAktivitasSaya(page);
    await page.getByRole('button', { name: 'Tambah Aktivitas', exact: true }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Tambah Aktivitas' });
    await sheet.getByRole('checkbox', { name: /catat saja/ }).click();
    await sheet.getByPlaceholder('Nama aktivitas').fill('Rekap hasil pencacahan (demo)');
    await bukaDanPotret(page, sheet.getByRole('button', { name: /^Tenggat/ }), '01-tambah-aktivitas');
    await tanpaInputBawaan(page);
    await pilihBesokLewatPapanKetik(page);
    await tutupKalender(page);
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Simpan' }).click();
    await expect.poll(() => terkirim.length).toBe(1);
    expect(terkirim[0].dueDate).toBe(await besok(page));
  });

  test('Aktivitas Saya: edit, tenggat dikosongkan', async ({ page }) => {
    const terkirim = await cegat(page, 'PATCH', /\/api\/v1\/aktivitas\/[^/]+$/);
    await bukaAktivitasSaya(page);
    await page.getByRole('button', { name: 'Edit aktivitas' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Edit Aktivitas' });
    await bukaDanPotret(page, sheet.getByRole('button', { name: /^Mulai/ }), '02-edit-aktivitas');
    await diBulanTersimpan(page, sheet.getByRole('button', { name: /^Mulai/ }));
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Hapus tanggal' }).last().click();
    await expect(sheet.getByRole('button', { name: 'Tenggat Pilih tanggal' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Simpan Perubahan' }).click();
    await expect.poll(() => terkirim.length).toBe(1);
    expect(terkirim[0].dueDate).toBeNull();
    expect(terkirim[0].startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('Kegiatan: tambah dan edit', async ({ page }) => {
    await masuk(page, 'ketua1');
    await page.goto('/kegiatan');
    await page.getByRole('button', { name: 'Tambah Kegiatan', exact: true }).first().click();
    const tambah = page.getByRole('dialog', { name: 'Tambah Kegiatan' });
    await bukaDanPotret(page, tambah.getByRole('button', { name: /^Mulai/ }), '03-tambah-kegiatan');
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await tambah.getByRole('button', { name: 'Batal' }).click();

    await page.getByRole('button', { name: 'Edit kegiatan', exact: true }).first().click();
    const edit = page.getByRole('dialog', { name: 'Edit Kegiatan' });
    await bukaDanPotret(page, edit.getByRole('button', { name: /^Selesai/ }), '04-edit-kegiatan');
    await diBulanTersimpan(page, edit.getByRole('button', { name: /^Selesai/ }));
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await expect(edit).toBeVisible();
  });

  test('Detail proyek: kegiatan dan aktivitasnya', async ({ page }) => {
    await masuk(page, 'ketua1');
    const list = await page.request.get('/api/v1/proyek?limit=1');
    const [proyek] = (await list.json()).data as { id: string }[];
    await page.goto(`/proyek/${proyek.id}`);
    await page.getByRole('tab', { name: 'Kegiatan' }).click();

    await page.getByRole('button', { name: 'Tambah Kegiatan', exact: true }).click();
    const tambah = page.getByRole('dialog', { name: 'Tambah Kegiatan' });
    await bukaDanPotret(page, tambah.getByRole('button', { name: /^Mulai/ }), '05-proyek-tambah-kegiatan');
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await tambah.getByRole('button', { name: 'Batal' }).click();

    await page.getByRole('button', { name: /^Edit kegiatan / }).first().click();
    const edit = page.getByRole('dialog', { name: 'Edit Kegiatan' });
    await bukaDanPotret(page, edit.getByRole('button', { name: /^Selesai/ }), '06-proyek-edit-kegiatan');
    await diBulanTersimpan(page, edit.getByRole('button', { name: /^Selesai/ }));
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await edit.getByRole('button', { name: 'Batal' }).click();

    await page.getByRole('button', { name: /^Rincian kegiatan / }).first().click();
    await page.getByRole('button', { name: 'Tambah Aktivitas', exact: true }).click();
    const tambahAktivitas = page.getByRole('dialog', { name: 'Tambah Aktivitas' });
    await bukaDanPotret(page, tambahAktivitas.getByRole('button', { name: /^Tenggat/ }), '07-proyek-tambah-aktivitas');
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await tambahAktivitas.getByRole('button', { name: 'Batal' }).click();

    await page.getByRole('button', { name: /^Edit aktivitas / }).first().click();
    const editAktivitas = page.getByRole('dialog', { name: 'Edit Aktivitas' });
    await bukaDanPotret(page, editAktivitas.getByRole('button', { name: /^Tenggat/ }), '08-proyek-edit-aktivitas');
    await diBulanTersimpan(page, editAktivitas.getByRole('button', { name: /^Tenggat/ }));
    await tanpaInputBawaan(page);
    await tutupKalender(page);
    await expect(editAktivitas).toBeVisible();
  });

  test('Delegasi Tugas: jadwal rilis dengan jam', async ({ page }) => {
    const terkirim = await cegat(page, 'POST', /\/schedule-release$/);
    await masuk(page, 'ketua1');
    await page.goto('/delegasi-tugas');
    await page.getByRole('button', { name: /Atur siklus/ }).first().click();
    await page.getByRole('button', { name: 'Jadwalkan rilis' }).first().click();
    const trigger = page.getByRole('button', { name: /^Waktu rilis terjadwal/ });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await expect(kalender(page)).toBeVisible();
    await tanpaInputBawaan(page);
    await pilihBesokLewatPapanKetik(page);
    await kalender(page).getByRole('combobox', { name: 'Jam' }).click();
    await page.getByRole('option', { name: '09', exact: true }).click();
    await kalender(page).getByRole('combobox', { name: 'Menit' }).click();
    await page.getByRole('option', { name: '30', exact: true }).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/09-jadwal-rilis.png` });
    await kalender(page).getByRole('button', { name: 'Selesai' }).click();
    await expect(kalender(page)).toBeHidden();
    await page.getByRole('button', { name: 'Simpan jadwal' }).click();
    await expect.poll(() => terkirim.length).toBe(1);
    expect(terkirim[0].scheduledReleaseAt).toBe(new Date(`${await besok(page)}T09:30:00+08:00`).toISOString());
  });
});

test.describe('ponsel: kalender muat di layar 390px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('aplikasi /m: Catat aktivitas', async ({ page }) => {
    const terkirim = await cegat(page, 'POST', /\/api\/v1\/aktivitas$/);
    await masuk(page, 'ketua1');
    await page.goto('/m');
    await page.getByRole('button', { name: 'Catat aktivitas' }).click();
    const sheet = page.getByRole('dialog', { name: 'Catat aktivitas' });
    await sheet.getByLabel('Nama aktivitas').fill('Rapat koordinasi (demo)');
    await bukaDanPotret(page, sheet.getByRole('button', { name: /^Tanggal/ }), '10-ponsel-catat-aktivitas');
    await tanpaInputBawaan(page);
    await pilihBesokLewatPapanKetik(page);
    await tutupKalender(page);
    await sheet.getByRole('button', { name: 'Simpan' }).click();
    await expect.poll(() => terkirim.length).toBe(1);
    const tanggal = await besok(page);
    expect(terkirim[0]).toMatchObject({ startDate: tanggal, dueDate: tanggal });
  });

  test('Aktivitas Saya: tambah', async ({ page }) => {
    await bukaAktivitasSaya(page);
    await page.getByRole('button', { name: 'Tambah Aktivitas', exact: true }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Tambah Aktivitas' });
    await bukaDanPotret(page, sheet.getByRole('button', { name: /^Tenggat/ }), '11-ponsel-tambah-aktivitas');
    await tutupKalender(page);
    await expect(sheet).toBeVisible();
  });

  test('Aktivitas Saya: edit, kalender di bulan tersimpan', async ({ page }) => {
    await bukaAktivitasSaya(page);
    await page.getByRole('button', { name: 'Edit aktivitas' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Edit Aktivitas' });
    const tenggat = sheet.getByRole('button', { name: /^Tenggat/ });
    await bukaDanPotret(page, tenggat, '14-ponsel-edit-aktivitas');
    await diBulanTersimpan(page, tenggat);
    await tutupKalender(page);
    await expect(sheet).toBeVisible();
  });

  test('Aktivitas Saya: rentang tanggal di baris tambah', async ({ page }) => {
    await bukaAktivitasSaya(page);
    await bukaDanPotret(page, page.getByRole('button', { name: 'Rentang tanggal' }), '15-ponsel-rentang-tanggal');
    await expect(kalender(page).getByRole('grid')).toHaveCount(1);
    await tutupKalender(page);
  });

  test('Kegiatan: tambah', async ({ page }) => {
    await masuk(page, 'ketua1');
    await page.goto('/kegiatan');
    await page.getByRole('button', { name: 'Tambah Kegiatan', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Tambah Kegiatan' });
    await bukaDanPotret(page, dialog.getByRole('button', { name: /^Selesai/ }), '12-ponsel-tambah-kegiatan');
    await tutupKalender(page);
    await expect(dialog).toBeVisible();
  });

  test('Delegasi Tugas: jadwal rilis', async ({ page }) => {
    await masuk(page, 'ketua1');
    await page.goto('/delegasi-tugas');
    await page.getByRole('button', { name: /Atur siklus/ }).first().click();
    await page.getByRole('button', { name: 'Jadwalkan rilis' }).first().click();
    await bukaDanPotret(page, page.getByRole('button', { name: /^Waktu rilis terjadwal/ }), '13-ponsel-jadwal-rilis');
    // Jam baru bisa diisi setelah tanggal dipilih.
    await expect(kalender(page).getByRole('combobox', { name: 'Jam' })).toBeDisabled();
  });
});
