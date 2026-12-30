/**
 * Kotak Masuk di Chromium sungguhan dengan API tiruan (page.route) dan data demo:
 * sanitasi HTML surel oleh DOMPurify, gambar luar disembunyikan sampai diizinkan,
 * iframe tanpa skrip, tata letak desktop dan 390px, serta form koneksi.
 * Tangkapan layar disimpan di test-results/kotak-masuk/ untuk ditinjau.
 */
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './roles';

test.use({ storageState: storageStatePath('pegawai') });

const SHOTS = 'test-results/kotak-masuk';
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const connected = {
  enabled: true,
  allowedDomain: 'contoh.bps.go.id',
  webmailUrl: 'https://mail.contoh.bps.go.id/',
  connection: { connected: true, status: 'ACTIVE', username: 'pegawai.demo@contoh.bps.go.id', connectedAt: '2026-12-25T00:00:00Z', lastErrorCode: null },
};

const now = Date.now();
const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3_600_000).toISOString();
const summaries = [
  { uid: 16, from: { name: 'Subbag Umum (demo)', address: 'umum@contoh.bps.go.id' }, subject: 'Undangan Rapat Evaluasi Kinerja Triwulan IV', date: iso(1), seen: false, hasAttachments: true, sizeBytes: 220_000 },
  { uid: 15, from: { name: 'Tim SE2026 (demo)', address: 'se2026@contoh.bps.go.id' }, subject: 'Jadwal pengolahan data minggu depan', date: iso(3), seen: false, hasAttachments: false, sizeBytes: 8_000 },
  { uid: 14, from: { name: 'Kepegawaian (demo)', address: 'kepegawaian@contoh.bps.go.id' }, subject: 'Pengingat pengisian SKP Desember', date: iso(26), seen: false, hasAttachments: false, sizeBytes: 5_000 },
  { uid: 13, from: { name: 'Rina Demo', address: 'rina.demo@contoh.bps.go.id' }, subject: 'Re: Bahan paparan Zona Integritas', date: iso(30), seen: true, hasAttachments: false, sizeBytes: 4_000 },
  { uid: 12, from: { name: 'Humas (demo)', address: 'humas@contoh.bps.go.id' }, subject: 'Rilis BRS 2 Januari 2027', date: iso(60), seen: true, hasAttachments: true, sizeBytes: 90_000 },
  { uid: 11, from: { name: 'Admin Surel (demo)', address: 'admin@contoh.bps.go.id' }, subject: 'Kuota kotak surat mencapai 80%', date: iso(90), seen: true, hasAttachments: false, sizeBytes: 3_000 },
];

const detail = {
  uid: 16,
  from: summaries[0].from,
  to: [{ name: 'Pegawai Demo', address: 'pegawai.demo@contoh.bps.go.id' }],
  cc: [],
  subject: summaries[0].subject,
  date: summaries[0].date,
  html: [
    `<p><img src="data:image/png;base64,${PIXEL}" width="1" height="1" alt="">Yth. Bapak/Ibu Ketua Tim,</p>`,
    '<p>Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri Rapat Evaluasi Kinerja Triwulan IV yang akan dilaksanakan pada:</p>',
    '<table><tr><td>Hari/tanggal</td><td>: Senin, 29 Desember 2026</td></tr><tr><td>Pukul</td><td>: 09.00 WITA</td></tr><tr><td>Tempat</td><td>: Ruang Rapat Lt. 2</td></tr></table>',
    '<p>Mohon membawa capaian kinerja tim masing-masing. Atas perhatiannya kami ucapkan terima kasih.</p>',
    '<p>Subbag Umum (data demo)</p>',
    '<img src="https://tracker.e2e.invalid/logo.png" alt="">',
  ].join(''),
  text: 'Yth. Bapak/Ibu Ketua Tim',
  attachments: [{ index: 1, filename: 'Undangan_Rapat_Evaluasi.pdf', mimeType: 'application/pdf', sizeBytes: 219_136 }],
};

/** Surel jahat demo: skrip, event handler, javascript:, form, dan pelacak. */
const malicious = {
  ...detail,
  uid: 15,
  from: summaries[1].from,
  subject: summaries[1].subject,
  attachments: [],
  html: [
    '<p>Jadwal pengolahan terlampir.</p>',
    '<img src="https://tracker.e2e.invalid/open.gif" alt="pelacak">',
    '<script>window.parent.postMessage("pwned","*");alert("xss")</script>',
    '<img src="x" onerror="alert(\'xss\')">',
    '<a href="javascript:alert(1)">tautan jahat</a> <a href="https://bps.go.id">BPS</a>',
    '<form action="https://evil.e2e.invalid"><input name="sandi"><button>Kirim</button></form>',
  ].join(''),
};

async function mockApi(page: Page, status: unknown = connected) {
  await page.route('**/api/v1/kotak-masuk', (route) => route.fulfill({ json: { success: true, data: status } }));
  await page.route('**/api/v1/kotak-masuk/pesan?**', (route) => {
    const unread = new URL(route.request().url()).searchParams.get('unread') === '1';
    const items = unread ? summaries.filter((m) => !m.seen) : summaries;
    return route.fulfill({
      json: { success: true, data: items, total: items.length, unreadCount: 3, pagination: { page: 1, limit: 25, total: items.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false } },
    });
  });
  await page.route('**/api/v1/kotak-masuk/pesan/16', (route) => route.fulfill({ json: { success: true, data: detail } }));
  await page.route('**/api/v1/kotak-masuk/pesan/15', (route) => route.fulfill({ json: { success: true, data: malicious } }));
}

test('desktop: daftar dan pembaca surel', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockApi(page);
  await page.goto('/kotak-masuk');

  await expect(page.getByRole('heading', { level: 1, name: 'Kotak Masuk' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Kotak Masuk', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tab', { name: 'Belum dibaca · 3' })).toBeVisible();
  await page.getByRole('button', { name: /Undangan Rapat Evaluasi/ }).click();

  const frame = page.getByTitle('Isi surel');
  await expect(frame.contentFrame().getByText('Ruang Rapat Lt. 2')).toBeVisible();
  await expect(page.getByText('Gambar dari luar disembunyikan untuk privasi.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Undangan_Rapat_Evaluasi\.pdf/ })).toHaveAttribute('href', '/api/v1/kotak-masuk/pesan/16/lampiran/1');
  await page.screenshot({ path: `${SHOTS}/01-desktop-pembaca.png` });
});

test('surel jahat: skrip dibuang dan gambar luar tidak dimuat sebelum diizinkan', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  const external: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('.e2e.invalid')) external.push(request.url());
  });
  await mockApi(page);
  await page.goto('/kotak-masuk');
  await page.getByRole('button', { name: /Jadwal pengolahan data/ }).click();

  const frame = page.getByTitle('Isi surel');
  await expect(frame.contentFrame().getByText('Jadwal pengolahan terlampir.')).toBeVisible();
  await expect(frame).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
  const srcdoc = (await frame.getAttribute('srcdoc')) ?? '';
  expect(srcdoc).not.toContain('<script');
  expect(srcdoc).not.toContain('onerror');
  expect(srcdoc).not.toContain('javascript:');
  expect(srcdoc).not.toContain('<form');
  expect(srcdoc).not.toContain('tracker.e2e.invalid');
  await expect(frame.contentFrame().getByRole('link', { name: 'BPS' })).toHaveAttribute('target', '_blank');
  expect(external).toEqual([]);

  await page.getByRole('button', { name: 'Tampilkan gambar' }).click();
  await expect(page.getByText('Gambar dari luar disembunyikan untuk privasi.')).toBeHidden();
  await expect(frame).toHaveAttribute('srcdoc', /https:\/\/tracker\.e2e\.invalid\/open\.gif/);
  expect(dialogs).toEqual([]);
});

test('390px: daftar lalu surel terbuka layar penuh', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page);
  await page.goto('/kotak-masuk');
  await expect(page.getByRole('button', { name: /Jadwal pengolahan data/ })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/02-ponsel-daftar.png` });
  await page.getByRole('button', { name: /Undangan Rapat Evaluasi/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: /Undangan Rapat Evaluasi/ })).toBeVisible();
  // Tunggu animasi geser sheet selesai agar tangkapan layar tidak setengah jalan.
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
  await page.screenshot({ path: `${SHOTS}/03-ponsel-pembaca.png` });
});

test('form koneksi kotak surat', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockApi(page, { ...connected, connection: null });
  await page.goto('/kotak-masuk');
  await expect(page.getByText('Hubungkan kotak surat kantor')).toBeVisible();
  await expect(page.getByLabel('Alamat surel')).toHaveAttribute('placeholder', 'nama@contoh.bps.go.id');
  await page.screenshot({ path: `${SHOTS}/04-desktop-hubungkan.png` });
});
