/**
 * Matriks role E2E. Akun berasal dari prisma/seeds/test-accounts.ts (sumber
 * tunggal); `.auth/<role>.json` dibuat project `setup`.
 */
import { TEST_ACCOUNTS, TEST_PASSWORD } from '../../prisma/seeds/test-accounts';

export { TEST_PASSWORD };

export interface DeniedCase {
  /** Kasus ditolak: halaman/API milik role lain, harus berakhir 403. */
  label: string;
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  /** Halaman yang memicu request; tanpa ini request dikirim langsung dengan sesi role. */
  page?: string;
}

export interface RoleCase {
  key: string;
  email: string;
  /** Teks khas dashboard role ini. */
  dashboardText: string;
  /** Halaman pertama setelah login (lihat landingPathForRole). */
  landingPath: '/task' | '/dashboard';
  /** Menu sidebar yang wajib tampil / tidak tampil. */
  nav: { visible: string[]; hidden: string[] };
  denied: DeniedCase | null;
}

const email = (key: string) => {
  const account = TEST_ACCOUNTS.find((row) => row.key === key);
  if (!account) throw new Error(`Akun uji ${key} tidak ada di TEST_ACCOUNTS`);
  return account.email;
};

export const storageStatePath = (key: string) => `.auth/${key}.json`;

const ikuPage: DeniedCase = { label: 'halaman IKU (Kepala/Bagian Umum/ketua tim)', method: 'GET', path: '/api/v1/iku', page: '/iku' };

export const ROLE_CASES: RoleCase[] = [
  {
    key: 'kepala',
    email: email('kepala'),
    landingPath: '/dashboard',
    dashboardText: 'Indikator Kinerja Individu JPT',
    nav: { visible: ['IKU', 'Pegawai'], hidden: ['WhatsApp Gagal'] },
    denied: { label: 'daftar WhatsApp gagal (khusus Super Admin)', method: 'GET', path: '/api/v1/integrations/whatsapp/failures' },
  },
  {
    key: 'superadmin',
    email: email('superadmin'),
    landingPath: '/dashboard',
    dashboardText: 'Indikator Kinerja Individu JPT',
    nav: { visible: ['IKU', 'Pegawai', 'Integrasi KIPAPP', 'WhatsApp Gagal'], hidden: [] },
    denied: null,
  },
  {
    key: 'umum',
    email: email('umum'),
    landingPath: '/dashboard',
    dashboardText: 'Total Pegawai',
    nav: { visible: ['Pegawai'], hidden: ['IKU'] },
    denied: { label: 'membuat IKU (khusus KEPALA)', method: 'POST', path: '/api/v1/iku' },
  },
  {
    key: 'pegawai',
    email: email('pegawai'),
    landingPath: '/task',
    dashboardText: 'RK Anggota Saya',
    nav: { visible: ['Aktivitas Saya'], hidden: ['IKU', 'Pegawai', 'Capaian'] },
    denied: ikuPage,
  },
  {
    key: 'auditor',
    email: email('auditor'),
    landingPath: '/dashboard',
    dashboardText: 'Indikator Kinerja Individu JPT',
    nav: { visible: ['Aktivitas Saya'], hidden: ['IKU', 'Pegawai'] },
    denied: ikuPage,
  },
];

/**
 * Isi dan kirim form login. Tunggu React memasang handler di form dulu: sebelum
 * hydration, submit jatuh ke submit HTML biasa dan isian tertimpa.
 */
export async function submitLogin(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login');
  await page.waitForFunction(() => {
    const form = document.querySelector('form');
    return !!form && Object.keys(form).some((key) => key.startsWith('__reactProps'));
  });
  await page.getByLabel('Email').fill(email);
  await page.locator('input#password').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
}
