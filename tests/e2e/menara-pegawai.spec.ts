import { expect, test, type Page } from '@playwright/test';

const employee = {
  id: '11111111-1111-4111-8111-111111111111', userId: '21111111-1111-4111-8111-111111111111', unitKerjaId: '31111111-1111-4111-8111-111111111111',
  role: 'PEGAWAI', nip: '199001012020011001', nipBps: '123456789', namaLengkap: 'Ayu Menara', email: 'ayu@menara.test',
  jabatan: 'Statistisi', jenisJabatan: 'FUNGSIONAL', golongan: 'III/a', tanggalMasuk: '2020-01-01T00:00:00.000Z',
  status: 'AKTIF', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', menaraPegawaiId: 'menara-ayu',
  unitKerja: { id: '31111111-1111-4111-8111-111111111111', code: '6500', name: 'BPS Kalimantan Utara' },
  user: { id: '21111111-1111-4111-8111-111111111111', email: 'login@kinara.test', name: 'Ayu', isActive: true },
};

async function login(page: Page, role: 'admin' | 'pegawai') {
  const email = role === 'admin' ? (process.env.E2E_ADMIN_EMAIL ?? 'admin@kinara.dev') : (process.env.E2E_PEGAWAI_EMAIL ?? 'anggota1@kinara.dev');
  const password = role === 'admin' ? (process.env.E2E_ADMIN_PASSWORD ?? 'admin123') : (process.env.E2E_PEGAWAI_PASSWORD ?? 'anggota1');
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.locator('input#password').fill(password);
  await Promise.all([page.waitForURL(/\/(dashboard|pegawai|$)/), page.getByRole('button', { name: 'Masuk' }).click()]);
}

async function mockEmployeeList(page: Page) {
  await page.route('**/api/v1/pegawai?**', (route) => route.fulfill({ json: { success: true, data: [employee], total: 1 } }));
}

test.describe('UI pegawai bersumber Menara', () => {
  test('admin sees stale/source state, read-only actions, and sync loading/result/error', async ({ page }) => {
    await login(page, 'admin');
    await mockEmployeeList(page);
    await page.route('**/api/v1/integrations/menara/sync', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { success: true, data: { status: 'SUCCEEDED', cursor: '9', isStale: true, readOnly: true, lastSuccessAt: '2026-01-01T00:00:00.000Z', summary: null } } });
      await new Promise((resolve) => setTimeout(resolve, 150));
      return route.fulfill({ json: { success: true, data: { created: 1, updated: 2, deactivated: 3 } } });
    });
    await page.goto('/pegawai');
    await expect(page.getByText('Data lebih dari 30 menit')).toBeVisible();
    await expect(page.getByText('Sumber: Menara')).toBeVisible();
    await expect(page.getByRole('button', { name: /Tambah Pegawai/ })).toHaveCount(0);
    await expect(page.locator('button').filter({ has: page.locator('svg.lucide-trash-2') })).toHaveCount(0);

    const sync = page.getByRole('button', { name: /Sync dari Menara/ });
    await sync.click();
    await expect(sync).toBeDisabled();
    await expect(page.getByText(/Sinkronisasi selesai: 1 baru, 2 diperbarui, 3 dinonaktifkan/)).toBeVisible();

    await page.unroute('**/api/v1/integrations/menara/sync');
    await page.route('**/api/v1/integrations/menara/sync', (route) => route.request().method() === 'POST'
      ? route.fulfill({ status: 502, json: { error: 'Sinkronisasi Menara gagal' } })
      : route.fulfill({ json: { success: true, data: { isStale: false, readOnly: true, lastSuccessAt: null } } }));
    await sync.click();
    await expect(page.getByText('Sinkronisasi gagal. Periksa status integrasi.')).toBeVisible();
  });

  test('non-admin cannot see Menara sync control', async ({ page }) => {
    await login(page, 'pegawai');
    await mockEmployeeList(page);
    await page.goto('/pegawai');
    await expect(page.getByText('Sinkronisasi Menara')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Sync dari Menara/ })).toHaveCount(0);
  });

  test('read-only detail exposes only local role and supervisor fields', async ({ page }) => {
    await login(page, 'admin');
    await page.route(`**/api/v1/pegawai/${employee.id}`, (route) => route.fulfill({ json: { success: true, data: employee } }));
    await mockEmployeeList(page);
    await page.route('**/api/v1/integrations/menara/sync', (route) => route.fulfill({ json: { success: true, data: { readOnly: true, isStale: false, lastSuccessAt: null } } }));
    await page.goto(`/pegawai/${employee.id}`);
    await page.getByRole('button', { name: 'Edit' }).click();
    await expect(page.getByText('Edit Data Lokal')).toBeVisible();
    await expect(page.getByText('Profil kepegawaian dikelola melalui Menara.')).toBeVisible();
    await expect(page.getByText('Role', { exact: true })).toBeVisible();
    await expect(page.getByText('Atasan', { exact: true })).toBeVisible();
    await expect(page.locator('input[name="nip"], input[name="email"], input[name="namaLengkap"]')).toHaveCount(0);
  });
});
