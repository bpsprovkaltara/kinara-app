/**
 * Foto bukti dukung dari form Catat aktivitas di PWA mobile, di Chromium sungguhan
 * dengan akun demo seed: foto diperkecil, lokasi GPS dibuang, orientasi dipertahankan,
 * lalu bukti tampil di panel dan bisa dihapus. Google Drive tidak aktif di lane ini,
 * jadi berkas tersimpan di Kinara. Tangkapan layar ada di test-results/bukti-dukung-mobile/.
 */
import { expect, test, type Page } from '@playwright/test';
import { submitLogin } from './roles';

const SHOTS = 'test-results/bukti-dukung-mobile';

/** Segmen EXIF minimal: Orientation 6 (kamera dipegang tegak) dan IFD GPS berisi LatitudeRef "S". */
function segmenExif(): Buffer {
  const tiff = Buffer.alloc(56);
  tiff.write('II', 0, 'latin1');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  const tag = (offset: number, id: number, type: number, count: number, value: number) => {
    tiff.writeUInt16LE(id, offset);
    tiff.writeUInt16LE(type, offset + 2);
    tiff.writeUInt32LE(count, offset + 4);
    tiff.writeUInt32LE(value, offset + 8);
  };
  tag(10, 0x0112, 3, 1, 6);
  tag(22, 0x8825, 4, 1, 38);
  tiff.writeUInt16LE(1, 38);
  tag(40, 0x0001, 2, 2, 'S'.charCodeAt(0));
  const isi = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const kepala = Buffer.from([0xff, 0xe1, 0, 0]);
  kepala.writeUInt16BE(isi.length + 2, 2);
  return Buffer.concat([kepala, isi]);
}

/** Foto 3000×2000 seperti keluaran kamera, dengan EXIF disisipkan setelah penanda awal JPEG. */
async function fotoKamera(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 2000;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#2a6';
    context.fillRect(0, 0, 3000, 2000);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const jpeg = Buffer.from(base64, 'base64');
  return Buffer.concat([jpeg.subarray(0, 2), segmenExif(), jpeg.subarray(2)]);
}

test('foto dari Catat aktivitas diperkecil, tanpa lokasi, dan bisa dihapus', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await submitLogin(page, 'anggota1@kinara.dev', 'anggota1');
  await page.waitForURL((url) => url.pathname !== '/login');
  await page.goto('/m');

  const foto = await fotoKamera(page);
  expect(foto.includes('Exif')).toBe(true);

  await page.getByRole('button', { name: 'Catat aktivitas' }).click();
  const form = page.getByRole('dialog', { name: 'Catat aktivitas' });
  await form.getByLabel('Nama aktivitas').fill('Supervisi lapangan (demo foto)');
  await expect(form.getByRole('button', { name: 'Ambil foto' })).toBeEnabled();
  await form.getByLabel('Foto dari kamera').setInputFiles({ name: 'image.jpg', mimeType: 'image/jpeg', buffer: foto });
  await expect(form.getByRole('button', { name: /^Batalkan Foto/ })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/01-form.png` });
  await form.getByRole('button', { name: 'Simpan' }).click();

  const panel = page.getByRole('dialog', { name: 'Bukti dukung' });
  const tautan = panel.getByRole('link', { name: /^Buka bukti Foto/ });
  await expect(tautan).toBeVisible();
  await expect(panel.getByText('Menunggu')).toBeVisible();
  await expect(form).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/02-panel.png` });

  const berkas = await page.request.get((await tautan.getAttribute('href'))!);
  expect(berkas.ok()).toBe(true);
  const terunggah = await berkas.body();
  expect(terunggah.includes('Exif')).toBe(false);
  const ukuran = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, terunggah.toString('base64'));
  // 3000×2000 yang dipegang tegak tampil 2000×3000, lalu dibatasi 1920 di sisi panjang.
  expect(ukuran).toEqual([1280, 1920]);

  await panel.getByRole('button', { name: /^Hapus bukti Foto/ }).click();
  await page.getByRole('dialog', { name: 'Hapus bukti dukung?' }).getByRole('button', { name: 'Hapus' }).click();
  await expect(panel.getByText('Belum ada bukti dukung.')).toBeVisible();
  await panel.getByRole('button', { name: 'Tutup' }).click();
  await expect(page.getByRole('button', { name: 'Bukti dukung Supervisi lapangan (demo foto)' }).first()).toBeVisible();

  await context.close();
});
