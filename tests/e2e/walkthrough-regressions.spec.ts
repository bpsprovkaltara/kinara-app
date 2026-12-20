import { expect, test } from '@playwright/test';
import { storageStatePath } from './roles';

test.describe('akses baca AUDITOR', () => {
  test.use({ storageState: storageStatePath('auditor') });

  test('membuka modul pelaksanaan tanpa aksi tulis', async ({ page }) => {
    const screens = [
      { path: '/task', action: 'Tambah Aktivitas' },
      { path: '/rk-anggota', action: 'Tambah RK Anggota' },
      { path: '/kegiatan', action: 'Tambah Kegiatan' },
      { path: '/bahan', action: 'Tambah Bahan' },
    ];

    for (const { path, action } of screens) {
      await test.step(path, async () => {
        await page.goto(path);
        await expect(page.getByRole('main')).toBeVisible();
        await expect(page.getByRole('button', { name: action, exact: true })).toHaveCount(0);
      });
    }

    await page.goto('/delegasi-tugas');
    await expect(page.getByText('Akses hanya baca', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delegasi Massal' })).toHaveCount(0);

    expect((await page.request.get('/api/v1/aktivitas')).status()).toBe(200);
    const mutation = await page.request.post('/api/v1/aktivitas', {
      data: { name: 'Aktivitas uji AUDITOR', status: 'TODO' },
    });
    expect(mutation.status()).toBe(403);
    expect(await mutation.json()).toMatchObject({ code: 'AUTHORIZATION_ERROR' });
  });
});

test.describe('PEGAWAI', () => {
  test.use({ storageState: storageStatePath('pegawai') });

  test('membuka RK Anggota tanpa meminta daftar Pegawai', async ({ page }) => {
    const directoryRequests: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname === '/api/v1/pegawai') directoryRequests.push(url.pathname);
    });
    const list = page.waitForResponse((response) =>
      new URL(response.url()).pathname === '/api/v1/rk-anggota',
    );
    await page.goto('/rk-anggota');
    expect((await list).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Tambah RK Anggota', exact: true }).first()).toBeVisible();
    expect(directoryRequests).toEqual([]);
  });
});
