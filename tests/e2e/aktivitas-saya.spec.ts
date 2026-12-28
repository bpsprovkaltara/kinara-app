/**
 * Aktivitas Saya memberi ruang utama untuk daftar: status ekstensi KIPAPP berupa
 * satu tombol kecil yang rinciannya terbuka utuh di layar, dan jumlah per status
 * berada di filter status pada toolbar, bukan di kartu terpisah.
 *
 * Memakai akun demo `anggota1` dari seed (semua data fiktif). Peramban E2E tidak
 * memasang ekstensi dan server uji tidak punya ID ekstensi, jadi statusnya "belum
 * tersedia" (laptop) atau "hanya di komputer" (ponsel); status lain diuji di
 * tests/component/kipapp/task-page-connection-card.test.tsx.
 * Tangkapan layar disimpan di `test-results/ui-screenshots/` untuk ditinjau.
 */
import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yViolations } from './accessibility';
import { submitLogin } from './roles';

const OUT_DIR = 'test-results/ui-screenshots';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${OUT_DIR}/${name}.png`, animations: 'disabled', caret: 'hide' });

async function openAktivitas(page: Page) {
  await submitLogin(page, 'anggota1@kinara.dev', 'anggota1');
  await page.waitForURL((url) => url.pathname === '/task');
  // Baris judul tabel + minimal dua aktivitas demo.
  await expect(page.getByRole('row').nth(2)).toBeVisible({ timeout: 25_000 });
}

/** Buka rincian status dan pastikan panelnya utuh di dalam lebar layar. */
async function openDetail(page: Page, status: string) {
  await page.getByRole('button', { name: status }).click();
  const panel = page.getByRole('dialog', { name: 'Status ekstensi KIPAPP' });
  await expect(panel).toBeVisible();
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(8);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width - 8);
  return panel;
}

test.describe('laptop', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('status KIPAPP sebaris dengan toggle dan tabel terlihat tanpa menggulir', async ({ page }) => {
    await openAktivitas(page);
    const status = page.getByRole('button', { name: 'KIPAPP: belum tersedia' });
    await expect(status).toBeVisible();
    await expect(page.getByText('Status Ekstensi Jembatan KIPAPP')).toHaveCount(0);

    const toggleBox = (await page.getByRole('group', { name: 'Keadaan tautan aktivitas' }).boundingBox())!;
    const statusBox = (await status.boundingBox())!;
    expect(Math.abs(statusBox.y - toggleBox.y)).toBeLessThanOrEqual(2);
    // Tabel mulai di atas tengah layar laptop, bukan di bawah lipatan.
    expect((await page.getByRole('table').first().boundingBox())!.y).toBeLessThan(768 * 0.6);
    await shot(page, '10-laptop-aktivitas-status-kipapp');

    const panel = await openDetail(page, 'KIPAPP: belum tersedia');
    await expect(panel.getByText(/Tidak ada yang perlu Anda pasang/)).toBeVisible();
    await expect(panel.getByRole('link', { name: /Pasang Ekstensi/ })).toHaveCount(0);
    await expectNoSeriousA11yViolations(page);
    await shot(page, '11-laptop-rincian-status-kipapp');
  });
});

test.describe('filter status', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('angka status menjumlah seluruh daftar dan ketukan menyaring lalu melepas', async ({ page }) => {
    await openAktivitas(page);
    const group = page.getByRole('group', { name: 'Filter status' });
    const count = async (label: string) => {
      const text = await group.getByRole('button', { name: new RegExp(`^${label}`) }).innerText();
      return Number(text.match(/\d+/)![0]);
    };
    const total = Number((await page.getByText(/^\d+ dari \d+ aktivitas$/).innerText()).match(/dari (\d+)/)![1]);
    const labels = ['To Do', 'In Progress', 'Review', 'Revisi', 'Selesai', 'Blocked'];
    const counts: number[] = [];
    for (const label of labels) counts.push(await count(label));
    expect(counts.reduce((sum, n) => sum + n, 0)).toBe(total);

    // Jumlah per status di data demo berbeda antar-run; pakai status yang paling banyak.
    const most = Math.max(...counts);
    const status = group.getByRole('button', { name: new RegExp(`^${labels[counts.indexOf(most)]}`) });
    await status.click();
    await expect(status).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(`${most} dari ${most} aktivitas`, { exact: true })).toBeVisible();
    // Angka status lain tetap, supaya bisa berpindah status tanpa melepas filter dulu.
    for (const [i, label] of labels.entries()) expect(await count(label)).toBe(counts[i]);
    await status.click();
    await expect(page.getByText(`${total} dari ${total} aktivitas`, { exact: true })).toBeVisible();
  });
});

test.describe('ponsel', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  });

  test('status KIPAPP satu baris dan rinciannya muat di layar', async ({ page }) => {
    await openAktivitas(page);
    const status = page.getByRole('button', { name: 'KIPAPP: hanya di komputer' });
    await expect(status).toBeVisible();
    expect((await status.boundingBox())!.height).toBeLessThanOrEqual(40);
    // Aksi toolbar tidak lagi terpotong di tepi kanan kartu.
    for (const name of ['Tambah Aktivitas', 'Kirim semua yang siap dikirim']) {
      const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(390 - 24);
    }
    await shot(page, '12-ponsel-aktivitas-status-kipapp');

    const panel = await openDetail(page, 'KIPAPP: hanya di komputer');
    await expect(panel.getByText(/Google Chrome/)).toBeVisible();
    await shot(page, '13-ponsel-rincian-status-kipapp');
  });
});
