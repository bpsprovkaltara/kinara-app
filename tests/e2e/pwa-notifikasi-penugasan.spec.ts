/**
 * Alarm penugasan di PWA mobile, di Chromium sungguhan dengan data demo seed
 * (akun ketua1@kinara.dev dan anggota1@kinara.dev, semua nama fiktif):
 * ketua mendelegasikan aktivitas, lalu anggota melihat angka di lonceng `/m`,
 * notifikasi di `/m/notifikasi`, dan tugas barunya di Tugas saya.
 * Tangkapan layar disimpan di test-results/pwa-notifikasi/ untuk ditinjau.
 */
import { expect, test, type Page } from '@playwright/test';
import { submitLogin } from './roles';

const SHOTS = 'test-results/pwa-notifikasi';
const NAMA_TUGAS = 'Rekap pencacahan minggu ini (demo PWA)';

/** Tunggu data selesai dimuat dan animasi berhingga selesai agar tangkapan layar tidak setengah jalan. */
async function tenang(page: Page) {
  await expect(page.getByText('Memuat…')).toHaveCount(0);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

async function masuk(page: Page, email: string, password: string) {
  await submitLogin(page, email, password);
  await page.waitForURL((url) => url.pathname !== '/login');
}

test('anggota melihat penugasan baru dari ketua di PWA mobile', async ({ browser }) => {
  const anggotaContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const anggota = await anggotaContext.newPage();
  await masuk(anggota, 'anggota1@kinara.dev', 'anggota1');
  const session = await (await anggota.request.get('/api/auth/session')).json();
  const anggotaPegawaiId: string = session?.user?.pegawai?.id;
  expect(anggotaPegawaiId).toBeTruthy();

  const ketuaContext = await browser.newContext();
  const ketua = await ketuaContext.newPage();
  await masuk(ketua, 'ketua1@kinara.dev', 'ketua1');
  const rkRes = await ketua.request.get(`/api/v1/rk-anggota?pegawaiId=${anggotaPegawaiId}&limit=50`);
  expect(rkRes.ok()).toBe(true);
  const rkList: Array<{ id: string; anggota: Array<{ pegawaiId: string }> }> = (await rkRes.json()).data;
  const rk = rkList.find((row) => row.anggota.some((a) => a.pegawaiId === anggotaPegawaiId));
  expect(rk, 'RK Anggota demo milik anggota1 di tim ketua1').toBeTruthy();

  const delegasi = await ketua.request.post('/api/v1/aktivitas/bulk', {
    data: { tasks: [{ rkAnggotaId: rk!.id, pegawaiId: anggotaPegawaiId, name: NAMA_TUGAS }] },
  });
  expect(delegasi.status(), await delegasi.text()).toBe(201);
  await ketuaContext.close();

  // Notifikasi dicatat setelah respons (after()); muat ulang sampai lonceng berangka.
  await expect(async () => {
    await anggota.goto('/m');
    await expect(anggota.getByRole('link', { name: /^Notifikasi, \d+ belum dibaca$/ })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  const lonceng = anggota.getByRole('link', { name: /^Notifikasi, \d+ belum dibaca$/ });
  await expect(lonceng.getByText(/^\d+$/)).toBeVisible();
  await tenang(anggota);
  await anggota.screenshot({ path: `${SHOTS}/01-hari-ini-lonceng.png` });

  await lonceng.click();
  await anggota.waitForURL('**/m/notifikasi');
  const item = anggota.getByRole('button', { name: 'Belum dibaca: Penugasan baru' }).first();
  await expect(item).toBeVisible();
  await expect(item).toContainText('Ketua tim mendelegasikan aktivitas baru kepada Anda');
  await tenang(anggota);
  await anggota.screenshot({ path: `${SHOTS}/02-notifikasi.png` });

  await item.click();
  await anggota.waitForURL('**/m/tugas');
  await expect(anggota.getByText(NAMA_TUGAS).first()).toBeVisible();
  await tenang(anggota);
  await anggota.screenshot({ path: `${SHOTS}/03-tugas-saya.png` });

  await anggotaContext.close();
});
