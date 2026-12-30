/** Batas HTTP masuk SSO Accounts (#202): proxy dan Auth.js asli, DB uji nyata, server OIDC tiruan. */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, setSystemTime, vi } from 'bun:test';
import { generateKeyPair } from 'jose';
import { CLIENT_ID, CLIENT_SECRET, startFakeAccounts } from '../../utils/fake-accounts';
import { ORIGIN, pasangHeader, Peramban, tujuan, type Aplikasi } from '../../utils/peramban';
import { createTestPegawai, createTestUnitKerja, createTestUser } from '../../utils/test-helpers';
import { prisma } from '@/infrastructure/database/prisma/client';

const accounts = await startFakeAccounts();
const env = {
  AUTH_SECRET: 'kinara-test-session-secret-32-bytes',
  AUTH_URL: ORIGIN,
  NEXTAUTH_URL: undefined,
  REDIS_URL: '',
  ACCOUNTS_SSO_ENABLED: 'true',
  ACCOUNTS_URL: accounts.origin,
  ACCOUNTS_CLIENT_ID: CLIENT_ID,
  ACCOUNTS_CLIENT_SECRET: CLIENT_SECRET,
  // Tetap terisi di produksi saat SSO dinyalakan.
  AUTH_GOOGLE_ID: 'google-client',
  AUTH_GOOGLE_SECRET: 'google-secret',
};
for (const [nama, nilai] of Object.entries(env)) vi.stubEnv(nama, nilai as string);

const { GET, POST } = await import('@/app/api/auth/[...nextauth]/route');
const { authMiddleware } = await import('@/infrastructure/auth/middleware');
const { getSafeSession } = await import('@/infrastructure/auth/safe-session');
const { POST: masukMobile } = await import('@/app/api/v1/auth/login/route');
const { GET: getMe } = await import('@/app/api/v1/auth/me/route');
const app: Aplikasi = { proxy: authMiddleware, GET, POST };

const JAM = 60 * 60 * 1000;
const EMAIL = `test-sso-202-${randomUUID()}-`;
let unitKerjaId: string;
let user: Awaited<ReturnType<typeof createTestUser>>;
let menaraId: string;
let klaim: Record<string, unknown>;
let peramban: Peramban;
let baris: number[];

const hitungBaris = () => Promise.all([prisma.user.count(), prisma.account.count()]);
const majukan = (ms: number) => setSystemTime(new Date(Date.now() + ms));
const ubahPegawai = (data: object) => prisma.user.update({ where: { id: user.id }, data: { pegawai: { update: data } } });

async function mulaiSso(p: Peramban): Promise<URL> {
  return new URL((await p.kirim('/api/auth/signin/accounts', { callbackUrl: '/dashboard' })).headers.get('location')!);
}
async function masukSso(p: Peramban, isi = klaim): Promise<Response> {
  return (await p.minta(accounts.approve(await mulaiSso(p), isi).href))!;
}
const masukSandi = (p: Peramban) =>
  p.kirim('/api/auth/callback/credentials', { email: user.email, password: 'Test123!', callbackUrl: '/dashboard' });

/** Buka halaman seperti peramban: ikuti pengalihan proxy dan server component sampai berhenti. */
async function buka(p: Peramban, path: string): Promise<string> {
  const { default: LoginLayout } = await import('@/app/(auth)/login/layout');
  const { default: HomePage } = await import('@/app/page');
  const { default: DashboardLayout } = await import('@/app/(dashboard)/layout');
  for (let lompatan = 0; lompatan < 6; lompatan++) {
    const res = await p.minta(path);
    if (res) {
      path = tujuan(res);
      continue;
    }
    try {
      if (path === '/') await HomePage();
      else if (path === '/login') await LoginLayout({ children: null });
      else await DashboardLayout({ children: null });
      return path;
    } catch (galat) {
      const digest = (galat as { digest?: string }).digest;
      if (!digest?.startsWith('NEXT_REDIRECT')) throw galat;
      path = digest.split(';')[2];
    }
  }
  throw new Error(`loop pengalihan, terakhir di ${path}`);
}

beforeAll(async () => {
  unitKerjaId = (await createTestUnitKerja(prisma)).id;
});

beforeEach(async () => {
  menaraId = `menara-${randomUUID()}`;
  klaim = { sub: 'sub-1', email: 'pribadi@example.com', name: 'Nama Google', menara_id: menaraId };
  user = await createTestUser(prisma, { email: `${EMAIL}${randomUUID()}@example.com` });
  await createTestPegawai(prisma, user.id, { unitKerjaId, menaraPegawaiId: menaraId });
  baris = await hitungBaris();
  peramban = new Peramban(app);
});

afterEach(() => {
  setSystemTime();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL } } });
  await prisma.unitKerja.delete({ where: { id: unitKerjaId } });
  await accounts.stop();
  await prisma.$disconnect();
});

describe('masuk lewat Accounts', () => {
  it('meminta authorization code dengan PKCE S256, state, dan nonce', async () => {
    const url = await mulaiSso(peramban);

    expect(url.origin).toBe(accounts.origin);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: `${ORIGIN}/api/auth/callback/accounts`,
      scope: 'openid profile email',
      code_challenge_method: 'S256',
      code_challenge: expect.any(String),
      state: expect.any(String),
      nonce: expect.any(String),
    });
  });

  it.each(['AKTIF', 'CUTI'])('menerima pegawai %s walaupun email Google berbeda', async (status) => {
    await ubahPegawai({ status });

    expect(tujuan(await masukSso(peramban))).toBe('/dashboard');
    expect((await peramban.sesi()).user).toMatchObject({ id: user.id, email: user.email, name: user.name });
    expect(await getSafeSession()).toMatchObject({ user: { id: user.id, pegawai: { role: 'PEGAWAI' } } });
    expect(await buka(peramban, '/dashboard')).toBe('/dashboard');
  });

  it('memetakan ke akun yang sama saat sub dan email berubah, tanpa baris User atau Account baru', async () => {
    const lain = await createTestUser(prisma, { email: `${EMAIL}${randomUUID()}@example.com` });
    baris = await hitungBaris();

    // Yang terakhir memakai email milik akun Kinara lain.
    for (const ganti of [{}, { sub: 'sub-2', email: 'baru@example.com' }, { sub: 'sub-3', email: lain.email }]) {
      const p = new Peramban(app);
      await masukSso(p, { ...klaim, ...ganti });
      expect((await p.sesi()).user.id).toBe(user.id);
    }
    // Masuk ulang di peramban yang masih punya sesi juga tidak menautkan akun.
    await masukSso(peramban);
    await masukSso(peramban, { ...klaim, sub: 'sub-4' });
    expect((await peramban.sesi()).user.id).toBe(user.id);
    expect(await hitungBaris()).toEqual(baris);
  });

  it('mematikan masuk Google langsung walaupun kredensialnya masih terisi', async () => {
    expect(Object.keys(await (await peramban.minta('/api/auth/providers'))!.json())).toEqual(['credentials', 'accounts']);
    const res = await peramban.kirim('/api/auth/signin/google', {});
    expect(res.headers.get('location') ?? '').not.toContain('accounts.google.com');
  });
});

describe('masuk ditolak tanpa sesi dan tanpa baris baru', () => {
  async function expectDitolak(res: Response, lokasi?: string) {
    if (lokasi) expect(tujuan(res)).toBe(lokasi);
    else expect(tujuan(res)).toStartWith('/login?error=');
    expect(peramban.cookie()).not.toContain('session-token');
    expect(await peramban.sesi()).toBeNull();
    expect(await hitungBaris()).toEqual(baris);
  }

  it('menara_id tidak terdaftar, walaupun email dan sub milik akun yang ada', async () => {
    const isi = { sub: user.id, email: user.email, name: user.name, menara_id: 'menara-lain' };
    await expectDitolak(await masukSso(peramban, isi), '/login?sso_error=no_access');
  });

  it.each([
    ['PENSIUN', { pegawai: { update: { status: 'PENSIUN' } } }],
    ['PINDAH', { pegawai: { update: { status: 'PINDAH' } } }],
    ['NON_AKTIF', { pegawai: { update: { status: 'NON_AKTIF' } } }],
    ['pegawai dihapus', { pegawai: { update: { deletedAt: new Date() } } }],
    ['akun dihapus', { deletedAt: new Date() }],
    ['akun nonaktif', { isActive: false }],
  ] as const)('%s', async (_kasus, data) => {
    await prisma.user.update({ where: { id: user.id }, data });
    await expectDitolak(await masukSso(peramban), '/login?sso_error=no_access');
  });

  it.each([['tidak ada', undefined], ['kosong', ''], ['bukan string', 1]])('klaim menara_id %s', async (_kasus, nilai) => {
    await expectDitolak(await masukSso(peramban, { ...klaim, menara_id: nilai }), '/login?sso_error=no_access');
  });

  it('state callback salah', async () => {
    const url = accounts.approve(await mulaiSso(peramban), klaim);
    url.searchParams.set('state', 'salah');
    const terbit = accounts.idTokens.length;
    await expectDitolak((await peramban.minta(url.href))!);
    expect(accounts.idTokens).toHaveLength(terbit);
  });

  it.each([
    ['nonce', { nonce: 'salah' }],
    ['issuer', { iss: 'https://penerbit-lain.example' }],
    ['audience', { aud: 'aplikasi-lain' }],
    ['masa berlaku', { exp: 1 }],
  ])('%s ID token salah', async (_kasus, ganti) => {
    const terbit = accounts.idTokens.length;
    await expectDitolak(await masukSso(peramban, { ...klaim, ...ganti }));
    // Ditolak karena isi tokennya, bukan karena penukaran kode gagal.
    expect(accounts.idTokens).toHaveLength(terbit + 1);
  });

  it('ID token ditandatangani kunci lain', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    const url = accounts.approve(await mulaiSso(peramban), klaim, privateKey);
    const terbit = accounts.idTokens.length;
    await expectDitolak((await peramban.minta(url.href))!);
    expect(accounts.idTokens).toHaveLength(terbit + 1);
  });
});

describe('umur dan isi sesi', () => {
  it('sesi SSO berakhir 12 jam setelah masuk walaupun terus dipakai', async () => {
    setSystemTime(new Date());
    await masukSso(peramban);

    for (let jam = 1; jam < 12; jam++) {
      majukan(JAM);
      expect(await peramban.minta('/dashboard')).toBeNull();
      // Klien mencoba memperpanjang sendiri; cookie-nya ditulis ulang dengan masa berlaku baru.
      expect((await peramban.perbaruiSesi({ ssoExpiresAt: Date.now() + 99 * JAM })).user.id).toBe(user.id);
    }
    majukan(JAM - 1000);
    expect(await peramban.minta('/dashboard')).toBeNull();
    expect(await getSafeSession()).not.toBeNull();
    const cookie = peramban.cookie();

    majukan(1000);
    // `auth()` menolak sendiri, tanpa bantuan proxy.
    pasangHeader({ cookie });
    expect(await getSafeSession()).toBeNull();
    // Proxy membaca token langsung: ia menolak dan menghapus cookie sebelum Auth.js dipanggil.
    expect(tujuan(await peramban.minta('/dashboard'))).toBe('/login');
    expect(peramban.cookie()).not.toContain('session-token');
  });

  it('cookie sesi kata sandi juga berumur 12 jam selama SSO aktif', async () => {
    setSystemTime(new Date());
    expect(tujuan(await masukSandi(peramban))).toBe('/dashboard');
    majukan(12 * JAM - 1000);
    expect(await peramban.minta('/dashboard')).toBeNull();
    majukan(2000);
    expect(tujuan(await peramban.minta('/dashboard'))).toBe('/login');
  });

  it('menyimpan ID token hanya di cookie terenkripsi', async () => {
    const { getToken } = await import('next-auth/jwt');
    await masukSso(peramban);
    const idToken = accounts.idTokens.at(-1)!;

    const headers = new Headers({ cookie: peramban.cookie() });
    expect(await getToken({ req: { headers }, secret: env.AUTH_SECRET })).toMatchObject({ authMethod: 'sso', idToken });

    expect(peramban.cookie()).not.toContain(idToken);
    expect(JSON.stringify(await peramban.sesi())).not.toContain(idToken);
    expect(JSON.stringify(await getSafeSession())).not.toContain(idToken);
  });
});

describe('sesi yang tidak lagi layak', () => {
  it.each([['SSO', masukSso], ['kata sandi', masukSandi]])('cookie %s berhenti di halaman masuk', async (_kasus, masuk) => {
    await masuk(peramban);
    await ubahPegawai({ status: 'PENSIUN' });
    expect(peramban.cookie()).toContain('session-token');

    for (const path of ['/login', '/dashboard']) expect(await buka(peramban, path)).toBe('/login');
  });

  it('/login tetap mengalihkan pengguna yang layak ke halaman perannya dan terbuka bagi tamu', async () => {
    expect(await buka(peramban, '/login')).toBe('/login');
    await masukSso(peramban);
    expect(await buka(peramban, '/login')).toBe('/task');
  });

  it('sesi SSO yang gugur tidak hidup lagi saat pegawai diaktifkan kembali', async () => {
    await masukSso(peramban);
    expect((await peramban.sesi()).user.id).toBe(user.id);
    await ubahPegawai({ status: 'NON_AKTIF' });
    expect(await peramban.sesi()).toBeNull();
    expect(peramban.cookie()).not.toContain('session-token');

    await ubahPegawai({ status: 'AKTIF' });
    expect(await peramban.sesi()).toBeNull();
  });
});

it('login mobile dan Bearer tetap berlaku 30 hari dan mendahului cookie saat SSO aktif', async () => {
  const res = await masukMobile(new Request(`${ORIGIN}/api/v1/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: user.email, password: 'Test123!' }),
  }));
  expect(res.status).toBe(200);
  const { data } = await res.json();
  expect(Date.parse(data.expiresAt) - Date.now()).toBeGreaterThan(29 * 24 * JAM);

  await masukSso(peramban);
  pasangHeader({ cookie: peramban.cookie(), authorization: `Bearer ${data.token}` });
  expect(await (await getMe()).json()).toMatchObject({ data: { id: user.id } });
  pasangHeader({ cookie: peramban.cookie(), authorization: 'Bearer invalid' });
  await expect(getMe()).rejects.toThrow();
});
