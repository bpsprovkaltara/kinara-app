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
const { GET: mulai } = await import('@/app/auth/sso/start/route');
const { GET: keluar } = await import('@/app/auth/sso/logout/route');
const app: Aplikasi = { proxy: authMiddleware, GET, POST, rute: { '/auth/sso/start': mulai, '/auth/sso/logout': keluar } };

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
  for (let lompatan = 0; lompatan < 8; lompatan++) {
    const res = await p.minta(path);
    if (res) {
      path = tujuan(res);
      if (path.startsWith(`${accounts.origin}/`)) {
        const authorize = new URL(path);
        expect(authorize.searchParams.get('prompt')).toBe('none');
        path = accounts.jawabSenyap(authorize).href.slice(ORIGIN.length);
      }
      continue;
    }
    const { pathname } = new URL(path, ORIGIN);
    try {
      if (pathname === '/') await HomePage();
      else if (pathname === '/login') await LoginLayout({ children: null });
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
  vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'true');
  vi.stubEnv('ACCOUNTS_ALLOW_PASSWORD_LOGIN', 'true');
  Object.assign(accounts.keadaan, { sesi: null, macet: false, rusak: null });
  accounts.panggilan.length = 0;
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await prisma.activityLog.deleteMany({ where: { actor: { email: { startsWith: EMAIL } } } });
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
    else expect(tujuan(res)).toBe('/login?sso_error=sso_denied');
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
    expect(tujuan(await peramban.minta('/dashboard'))).toBe('/login?next=%2Fdashboard');
    expect(peramban.cookie()).not.toContain('session-token');
  });

  it('cookie sesi kata sandi juga berumur 12 jam selama SSO aktif', async () => {
    setSystemTime(new Date());
    expect(tujuan(await masukSandi(peramban))).toBe('/dashboard');
    majukan(12 * JAM - 1000);
    expect(await peramban.minta('/dashboard')).toBeNull();
    majukan(2000);
    expect(tujuan(await peramban.minta('/dashboard'))).toBe('/login?next=%2Fdashboard');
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

    expect(await buka(peramban, '/login')).toBe('/login');
    // Cookie-nya sudah dibuang, jadi berikutnya diperlakukan seperti tamu.
    expect(await buka(peramban, '/dashboard')).toBe('/login?next=%2Fdashboard');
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

  // Cookie milik pengguna lain: identitas Bearer harus menang.
  const lain = await createTestUser(prisma, { email: `${EMAIL}${randomUUID()}@example.com` });
  await createTestPegawai(prisma, lain.id, { unitKerjaId, menaraPegawaiId: `${menaraId}-lain` });
  await masukSso(peramban, { ...klaim, menara_id: `${menaraId}-lain` });
  expect((await peramban.sesi()).user.id).toBe(lain.id);
  pasangHeader({ cookie: peramban.cookie(), authorization: `Bearer ${data.token}` });
  expect(await (await getMe()).json()).toMatchObject({ data: { id: user.id } });
  pasangHeader({ cookie: peramban.cookie(), authorization: 'Bearer invalid' });
  await expect(getMe()).rejects.toThrow();
});

describe('pemeriksaan senyap', () => {
  it.each(['/task?periode=2026', '/dashboard'])('membawa pengguna Accounts langsung ke %s', async (path) => {
    accounts.keadaan.sesi = klaim;

    expect(await buka(peramban, path)).toBe(path);
    expect((await peramban.sesi()).user.id).toBe(user.id);
    expect(peramban.cookie()).not.toContain('sso_ctx_');
    expect(peramban.cookie()).not.toContain('sso_probe');
  });

  it('membawa pengguna dari halaman masuk ke halaman perannya', async () => {
    accounts.keadaan.sesi = klaim;

    expect(await buka(peramban, '/login')).toBe('/task');
  });
});

const mulaiDi = (next: string, mode = 'redirect') => `/auth/sso/start?${new URLSearchParams({ mode, next })}`;
const keLogin = (next: string, galat?: string) =>
  `/login?${new URLSearchParams({ ...(galat && { sso_error: galat }), next })}`;
/** Buka titik mulai SSO dan kembalikan alamat authorize Accounts yang dituju. */
async function keAccounts(p: Peramban, next = '/task?periode=2026', mode?: string): Promise<URL> {
  return new URL(tujuan(await p.minta(mulaiDi(next, mode))));
}
const callback = async (p: Peramban, url: URL) => tujuan(await p.minta(url.href));

describe('pemeriksaan senyap berhenti tanpa loop', () => {
  it('tanpa sesi Accounts: halaman masuk bersih, tidak diulang selama 60 detik', async () => {
    setSystemTime(new Date());
    expect(await buka(peramban, '/task')).toBe(keLogin('/task'));
    expect(await peramban.sesi()).toBeNull();
    expect(await peramban.minta('/login')).toBeNull();

    majukan(61_000);
    expect(tujuan(await peramban.minta('/login'))).toBe('/auth/sso/start?mode=silent');
  });

  it.each(['login_required', 'interaction_required', 'account_selection_required', 'consent_required'])(
    '%s tampil tanpa pesan galat dan membawa tujuan',
    async (error) => {
      const url = await keAccounts(peramban, '/task', 'silent');
      expect(await callback(peramban, accounts.tolak(url, error))).toBe(keLogin('/task'));
    },
  );

  it('access_denied menjelaskan kegagalan dan tetap membawa tujuan', async () => {
    const url = await keAccounts(peramban, '/task', 'silent');
    expect(await callback(peramban, accounts.tolak(url, 'access_denied'))).toBe(keLogin('/task', 'sso_denied'));
  });

  it('jawaban belum masuk tanpa cookie konteks maupun penanda tidak kembali ke /login yang bersih', async () => {
    const url = accounts.tolak(await keAccounts(peramban, '/task', 'silent'), 'login_required');
    expect(await callback(new Peramban(app), url)).toBe('/login?sso_error=sso_denied');
  });

  it.each(['logged_out=1', 'local=1', 'sso_error=sso_denied', 'error=AccessDenied'])('tidak berjalan di /login?%s', async (query) => {
    expect(await peramban.minta(`/login?${query}`)).toBeNull();
  });

  it('tidak dipicu halaman depan, POST, atau HEAD', async () => {
    expect(await peramban.minta('/')).toBeNull();
    expect(await peramban.minta('/kebijakan-privasi')).toBeNull();
    for (const method of ['POST', 'HEAD']) expect(await peramban.minta('/login', { method })).toBeNull();
  });

  // Router Next.js mengulang sebagai navigasi dokumen saat menerima 204, jadi <Link href="/login">
  // dan redirect di navigasi klien tetap memicu pemeriksaan; prefetch berhenti di 204.
  it.each([{ 'sec-fetch-dest': 'empty' }, { 'sec-purpose': 'prefetch' }] as Record<string, string>[])(
    'permintaan %j dialihkan ke titik mulai yang menjawab 204 tanpa cookie dan tanpa memanggil Accounts',
    async (headers) => {
      const mulaiSenyap = tujuan(await peramban.minta('/login?next=%2Ftask', { headers }));
      expect(mulaiSenyap).toBe('/auth/sso/start?mode=silent&next=%2Ftask');
      expect((await peramban.minta(mulaiSenyap, { headers }))!.status).toBe(204);
      expect(peramban.cookie()).toBe('');
      expect(accounts.panggilan).toEqual([]);
    },
  );

  it('login mobile, Bearer, API sinkronisasi, dan cron tidak pernah dialihkan', async () => {
    expect(await peramban.minta('/api/v1/auth/login', { method: 'POST' })).toBeNull();
    expect(await peramban.minta('/api/v1/sync/tim', { headers: { authorization: 'Bearer knr_x' } })).toBeNull();
    expect(await peramban.minta('/api/v1/cron/notifikasi', { method: 'POST' })).toBeNull();
    for (const headers of [{}, { authorization: 'Bearer buruk' }] as Record<string, string>[]) {
      expect((await peramban.minta('/api/v1/tim', { headers }))!.status).toBe(401);
    }
    // Bearer pada halaman: diteruskan atau ditolak seperti sebelumnya, tidak dialihkan ke SSO.
    for (const path of ['/task', '/login']) {
      expect((await peramban.minta(path, { headers: { authorization: 'Bearer buruk' } }))!.status).toBe(401);
    }
  });

  it.each(['//jahat.example', 'https://jahat.example/x', '/\\jahat.example', '/\t/jahat.example', '/login', '/auth/sso/start'])(
    'menolak tujuan %j',
    async (next) => {
      const url = await keAccounts(peramban, next);
      expect(await callback(peramban, accounts.approve(url, klaim))).toBe('/');
    },
  );
});

describe('Accounts tidak sehat', () => {
  it('mengembalikan pengguna dalam 5 detik bila Accounts tidak menjawab, kata sandi tetap bisa', async () => {
    accounts.keadaan.macet = true;
    const awal = performance.now();
    expect(tujuan(await peramban.minta(mulaiDi('/task')))).toBe(keLogin('/task', 'sso_unavailable'));
    expect(performance.now() - awal).toBeLessThan(5000);
    expect(tujuan(await masukSandi(peramban))).toBe('/dashboard');
  }, 10_000);

  it.each([true, '/token', '/jwks'])('mengembalikan pengguna dalam 5 detik bila macet saat callback (%j)', async (macet) => {
    setSystemTime(new Date());
    majukan(11 * 60_000); // Simpanan kunci JWKS di aplikasi habis setelah 10 menit.
    const url = accounts.approve(await keAccounts(peramban, '/task'), klaim);
    accounts.keadaan.macet = macet;
    const awal = performance.now();
    expect(await callback(peramban, url)).toBe(keLogin('/task', 'sso_unavailable'));
    expect(performance.now() - awal).toBeLessThan(5000);
  }, 10_000);

  it.each(['/token', '/jwks'])('menyebut gangguan layanan tanpa mengulang bila %s rusak', async (alamat) => {
    setSystemTime(new Date());
    majukan(11 * 60_000); // Simpanan kunci JWKS di aplikasi habis setelah 10 menit.
    const url = accounts.approve(await keAccounts(peramban, '/task'), klaim);
    accounts.keadaan.rusak = alamat;
    expect(await callback(peramban, url)).toBe(keLogin('/task', 'sso_unavailable'));
  });
});

describe('cookie state dan PKCE hilang', () => {
  it('mengulang satu kali lalu pengguna masuk tanpa pesan galat', async () => {
    const url = await keAccounts(peramban);
    peramban.habiskanState();
    const ulang = new URL(await callback(peramban, accounts.approve(url, klaim)));

    expect(ulang.origin).toBe(accounts.origin);
    expect(ulang.searchParams.has('prompt')).toBe(false);
    expect(await callback(peramban, accounts.approve(ulang, klaim))).toBe('/task?periode=2026');
    expect((await peramban.sesi()).user.id).toBe(user.id);
  });

  it('berhenti di halaman masuk pada kegagalan kedua', async () => {
    const url = await keAccounts(peramban);
    peramban.habiskanState();
    const ulang = new URL(await callback(peramban, accounts.approve(url, klaim)));
    peramban.habiskanState();
    expect(await callback(peramban, accounts.approve(ulang, klaim))).toBe(keLogin('/task?periode=2026', 'sso_denied'));
    expect(await peramban.sesi()).toBeNull();
  });

  it('dua tab yang masuk bersamaan sama-sama sampai di tujuannya', async () => {
    const pertama = await keAccounts(peramban, '/task');
    const kedua = await keAccounts(peramban, '/proyek');
    const ulang = new URL(await callback(peramban, accounts.approve(pertama, klaim)));
    expect(await callback(peramban, accounts.approve(ulang, klaim))).toBe('/task');
    // Sesi sudah ada, jadi tab kedua tidak perlu mengulang.
    expect(await callback(peramban, accounts.approve(kedua, klaim))).toBe('/proyek');
  });

  it('menyimpan paling banyak empat cookie konteks', async () => {
    for (let i = 0; i < 6; i++) await keAccounts(peramban);
    const url = await keAccounts(peramban, '/proyek');
    expect(peramban.cookie().match(/sso_ctx_/g)).toHaveLength(4);
    expect(await callback(peramban, accounts.approve(url, klaim))).toBe('/proyek');
  });

  it('mode tab menuju /auth/sso/complete, juga saat ditolak, tanpa membuat sesi', async () => {
    const start = `/auth/sso/start?mode=tab&rid=permintaan-1&next=%2Ftask`;
    const url = new URL(tujuan(await peramban.minta(start)));
    expect(url.searchParams.has('prompt')).toBe(false);
    expect(await callback(peramban, accounts.tolak(url, 'access_denied')))
      .toBe('/auth/sso/complete?rid=permintaan-1&next=%2Ftask&error=sso_denied');
    expect(await peramban.sesi()).toBeNull();

    const sah = new URL(tujuan(await peramban.minta(start)));
    expect(await callback(peramban, accounts.approve(sah, klaim))).toBe('/auth/sso/complete?rid=permintaan-1&next=%2Ftask');
  });

  it('halaman /auth/sso/complete memeriksa sesi ke database sebelum melapor berhasil', async () => {
    const { default: SsoCompletePage } = await import('@/app/auth/sso/complete/page');
    const params = Promise.resolve({ rid: 'permintaan-1', next: '/task' });

    // Tanpa sesi: langsung redirect, tidak pernah merender SsoCompleteClient.
    pasangHeader({});
    await expect(SsoCompletePage({ searchParams: params })).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT;replace;/task'),
    });

    // Dengan sesi SSO sah: merender komponen selesai.
    await masukSso(peramban);
    pasangHeader({ cookie: peramban.cookie() });
    expect(await SsoCompletePage({ searchParams: params })).toBeTruthy();

    // Setelah pegawai nonaktif, cookie lama ditolak database dan halaman redirect.
    await ubahPegawai({ status: 'NON_AKTIF' });
    pasangHeader({ cookie: peramban.cookie() });
    await expect(SsoCompletePage({ searchParams: params })).rejects.toMatchObject({
      digest: expect.stringContaining('NEXT_REDIRECT;replace;/task'),
    });
  });
});

describe('keluar', () => {
  const keluarDari = (p: Peramban, headers?: Record<string, string>) => p.minta('/auth/sso/logout', { headers });

  it('mengakhiri sesi Kinara dan Accounts tanpa langsung masuk lagi', async () => {
    await masukSso(peramban);
    const url = new URL(tujuan(await keluarDari(peramban)));

    expect(url.origin + url.pathname).toBe(`${accounts.origin}/api/auth/oauth2/end-session`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      id_token_hint: accounts.idTokens.at(-1)!,
      post_logout_redirect_uri: `${ORIGIN}/login?logged_out=1`,
    });
    expect(peramban.cookie()).not.toContain('session-token');
    expect(await peramban.sesi()).toBeNull();
    expect(await peramban.minta('/login?logged_out=1')).toBeNull();
  });

  it('sesi kata sandi hanya mengakhiri sesi lokal', async () => {
    await masukSandi(peramban);
    expect(tujuan(await keluarDari(peramban))).toBe('/login?logged_out=1');
    expect(peramban.cookie()).not.toContain('session-token');
  });

  it('saat SSO mati tujuannya tetap /login, juga untuk sesi yang masuk lewat SSO', async () => {
    for (const masuk of [masukSandi, masukSso]) {
      await masuk(peramban);
      vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'false');
      expect(tujuan(await keluarDari(peramban))).toBe('/login');
      expect(peramban.cookie()).not.toContain('session-token');
      vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'true');
    }
  });

  it('ID token yang sudah habis tidak dikirim ke Accounts', async () => {
    setSystemTime(new Date());
    await masukSso(peramban);
    majukan(11 * JAM);
    await peramban.sesi(); // Cookie masih diperpanjang walaupun sesi SSO-nya berakhir pada jam ke-12.
    majukan(JAM + 1000);
    // Langsung ke route handler: di sini tidak ada proxy yang menghapus cookie lebih dulu.
    const cookie = peramban.cookie();
    pasangHeader({ cookie });
    const { NextRequest } = await import('next/server');
    const res = await keluar(new NextRequest(`${ORIGIN}/auth/sso/logout`, { headers: { cookie, 'sec-fetch-site': 'same-origin' } }));

    expect(tujuan(res)).toBe('/login?logged_out=1');
  });

  it('tidak bisa dipicu situs lain atau prefetch', async () => {
    await masukSso(peramban);
    expect(tujuan(await keluarDari(peramban, { 'sec-fetch-site': 'cross-site' }))).toBe('/');
    expect(tujuan(await keluarDari(peramban, { 'sec-fetch-site': '' }))).toBe('/');
    expect((await keluarDari(peramban, { 'sec-fetch-dest': 'empty' }))!.status).toBe(204);
    expect((await peramban.sesi()).user.id).toBe(user.id);
    // Peramban lama tanpa Sec-Fetch-Site: dikenali dari halaman asalnya.
    const lama = { 'sec-fetch-site': '', referer: `${ORIGIN}/task` };
    expect(tujuan(await keluarDari(peramban, lama))).toStartWith(accounts.origin);
  });
});

describe('cookie yang terbit sebelum SSO dinyalakan', () => {
  async function masukSebelumSso(): Promise<void> {
    vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'false');
    expect(tujuan(await masukSandi(peramban))).toBe('/dashboard');
  }
  const nyalakan = () => vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'true');

  it('tetap berlaku selama SSO mati, tanpa pengalihan SSO', async () => {
    await masukSebelumSso();
    expect(await buka(peramban, '/dashboard')).toBe('/dashboard');
    expect((await peramban.sesi()).user.id).toBe(user.id);
    expect(await getSafeSession()).not.toBeNull();

    const tamu = new Peramban(app);
    expect(await tamu.minta('/login')).toBeNull();
    expect(await tamu.minta('/task')).toBeNull();
    expect(tujuan(await tamu.minta('/dashboard'))).toBe('/login');
  });

  it('ditolak proxy, auth(), dan /api/auth/session tanpa diperpanjang', async () => {
    await masukSebelumSso();
    const cookie = peramban.cookie();
    nyalakan();

    pasangHeader({ cookie });
    expect(await getSafeSession()).toBeNull();
    expect((await peramban.minta('/api/v1/tim'))!.status).toBe(401);
    expect(peramban.cookie()).not.toContain('session-token');

    // Langsung ke Auth.js (di luar matcher proxy): cookie dihapus, bukan ditulis ulang.
    const res = await GET(new (await import('next/server')).NextRequest(`${ORIGIN}/api/auth/session`, { headers: { cookie } }));
    expect(await res.json()).toBeNull();
    expect(res.headers.getSetCookie().join()).toMatch(/session-token=;/);
  });

  it.each(['/task', '/login'])('dari %s pemiliknya masuk lagi lewat pemeriksaan senyap', async (path) => {
    await masukSebelumSso();
    nyalakan();
    accounts.keadaan.sesi = klaim;

    expect(await buka(peramban, path)).toBe('/task');
    expect((await peramban.sesi()).user.id).toBe(user.id);
    // Sesi baru dari SSO, bukan cookie lama yang diteruskan.
    const { getToken } = await import('next-auth/jwt');
    const headers = new Headers({ cookie: peramban.cookie() });
    expect(await getToken({ req: { headers }, secret: env.AUTH_SECRET })).toMatchObject({ authMethod: 'sso' });
  });

  it('tanpa sesi Accounts berhenti di halaman masuk, lalu bisa masuk dengan kata sandi', async () => {
    await masukSebelumSso();
    nyalakan();

    expect(await buka(peramban, '/dashboard')).toBe(keLogin('/dashboard'));
    expect(tujuan(await masukSandi(peramban))).toBe('/dashboard');
    expect(await buka(peramban, '/dashboard')).toBe('/dashboard');
    expect((await peramban.sesi()).user.id).toBe(user.id);
  });

  it('token Bearer mobile tidak terkena, terbit sebelum maupun sesudah SSO dinyalakan', async () => {
    const masuk = async () => (await (await masukMobile(new Request(`${ORIGIN}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: user.email, password: 'Test123!' }),
    }))).json()).data.token as string;
    vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'false');
    const lama = await masuk();
    nyalakan();

    for (const token of [lama, await masuk()]) {
      pasangHeader({ authorization: `Bearer ${token}` });
      expect(await (await getMe()).json()).toMatchObject({ data: { id: user.id } });
      expect(await peramban.minta('/api/v1/auth/me', { headers: { authorization: `Bearer ${token}` } })).toBeNull();
    }
  });
});

describe('cookie sesi yang tidak lagi layak dibuang', () => {
  const nonaktifkan = () => ubahPegawai({ status: 'NON_AKTIF' });
  const masukCara = [['SSO', masukSso], ['kata sandi', masukSandi]] as const;

  describe.each(masukCara)('sesi %s', (_cara, masuk) => {
    it.each(['/dashboard', '/login'])('hilang saat membuka %s dan tidak hidup lagi sesudah aktif kembali', async (path) => {
      await masuk(peramban);
      await nonaktifkan();

      await buka(peramban, path);
      expect(peramban.cookie()).not.toContain('session-token');

      await ubahPegawai({ status: 'AKTIF' });
      expect(await peramban.sesi()).toBeNull();
      expect(await buka(peramban, '/dashboard')).toStartWith('/login');
    });
  });

  it.each(['/login?logged_out=1', '/login?local=1', '/login?sso_error=sso_denied', '/login?error=AccessDenied'])(
    'juga di %s, tanpa memanggil Accounts',
    async (path) => {
      await masukSandi(peramban);
      await nonaktifkan();

      expect(await buka(peramban, path)).toBe(path);
      expect(peramban.cookie()).not.toContain('session-token');
      expect(accounts.panggilan).toEqual([]);
    },
  );

  it('juga saat penahan pemeriksaan senyap masih aktif', async () => {
    await peramban.minta(mulaiDi('/task', 'silent'));
    await masukSandi(peramban);
    await nonaktifkan();
    expect(peramban.cookie()).toContain('sso_probe=1');

    expect(await buka(peramban, '/login')).toBe('/login');
    expect(peramban.cookie()).not.toContain('session-token');
  });

  it('sesi yang sah di /login?logged_out=1 tetap masuk', async () => {
    await masukSso(peramban);

    expect(await buka(peramban, '/login?logged_out=1')).toBe('/task');
    expect((await peramban.sesi()).user.id).toBe(user.id);
  });

  it('dibuang saat akun ditolak di callback, tetapi sesi sah tidak ikut terhapus', async () => {
    await masukSandi(peramban);
    expect(tujuan(await masukSso(peramban, { ...klaim, menara_id: 'menara-lain' }))).toBe('/login?sso_error=no_access');
    expect((await peramban.sesi()).user.id).toBe(user.id);

    await nonaktifkan();
    expect(tujuan(await masukSso(peramban))).toBe('/login?sso_error=no_access');
    expect(peramban.cookie()).not.toContain('session-token');
  });
});

describe('akses admin darurat dan audit masuk lokal', () => {
  const masukSandiUntuk = (p: Peramban, email: string, password = 'Test123!') =>
    p.kirim('/api/auth/callback/credentials', { email, password, callbackUrl: '/dashboard' });

  const cariAudit = (userId: string) =>
    prisma.activityLog.findMany({ where: { actorId: userId, verb: 'emergency_local_login' } });

  it('mencatat audit pada keberhasilan masuk kata sandi saat SSO aktif, bukan saat gagal atau masuk SSO', async () => {
    await masukSso(peramban);
    expect(await cariAudit(user.id)).toHaveLength(0);

    await masukSandiUntuk(new Peramban(app), user.email, 'Salah123!');
    expect(await cariAudit(user.id)).toHaveLength(0);

    const p = new Peramban(app);
    expect(tujuan(await masukSandiUntuk(p, user.email))).toBe('/dashboard');
    const logs = await cariAudit(user.id);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ entityType: 'user', entityId: user.id, actorId: user.id, verb: 'emergency_local_login' });
    expect(JSON.stringify(logs[0])).not.toContain('Test123!');
  });

  it('ACCOUNTS_ALLOW_PASSWORD_LOGIN=emergency_only menolak pegawai tertaut Menara di web, meloloskan admin lokal, dan tidak mengubah login mobile', async () => {
    const adminLokal = await createTestUser(prisma, { email: `${EMAIL}admin-${randomUUID()}@example.com` });
    await createTestPegawai(prisma, adminLokal.id, { unitKerjaId, menaraPegawaiId: null, role: 'SUPER_ADMIN' });
    vi.stubEnv('ACCOUNTS_ALLOW_PASSWORD_LOGIN', 'emergency_only');

    // Pegawai tertaut Menara ditolak di login web tanpa sesi maupun log audit.
    const ditolak = new Peramban(app);
    await masukSandiUntuk(ditolak, user.email);
    expect(await ditolak.sesi()).toBeNull();
    expect(await cariAudit(user.id)).toHaveLength(0);

    // Admin lokal tanpa menaraPegawaiId boleh masuk dan tercatat di audit.
    const pAdmin = new Peramban(app);
    expect(tujuan(await masukSandiUntuk(pAdmin, adminLokal.email))).toBe('/dashboard');
    expect((await pAdmin.sesi()).user.id).toBe(adminLokal.id);
    expect(await cariAudit(adminLokal.id)).toHaveLength(1);

    // Mobile login (Bearer) untuk pegawai tertaut Menara TIDAK berubah.
    const resMobile = await masukMobile(new Request(`${ORIGIN}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: user.email, password: 'Test123!' }),
    }));
    expect(resMobile.status).toBe(200);
    expect(await cariAudit(user.id)).toHaveLength(0);

    // Nilai kebijakan salah ketik gagal tertutup, juga untuk admin lokal.
    vi.stubEnv('ACCOUNTS_ALLOW_PASSWORD_LOGIN', 'salah_ketik');
    const gagalTertutup = new Peramban(app);
    await masukSandiUntuk(gagalTertutup, adminLokal.email);
    expect(await gagalTertutup.sesi()).toBeNull();
  });

  it('saat SSO mati, masuk kata sandi meloloskan pegawai tertaut Menara tanpa audit darurat', async () => {
    vi.stubEnv('ACCOUNTS_SSO_ENABLED', 'false');
    vi.stubEnv('ACCOUNTS_ALLOW_PASSWORD_LOGIN', 'emergency_only');

    expect(tujuan(await masukSandi(peramban))).toBe('/dashboard');
    expect((await peramban.sesi()).user.id).toBe(user.id);
    expect(await cariAudit(user.id)).toHaveLength(0);
  });
});
