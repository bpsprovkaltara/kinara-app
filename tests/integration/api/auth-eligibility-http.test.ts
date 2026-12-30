import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, mock, vi } from 'bun:test';
import type { NextRequest } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { createTestPegawai, createTestUnitKerja, createTestUser } from '../../utils/test-helpers';

const origin = 'http://localhost:3000';
const emailPrefix = `test-auth-201-${randomUUID()}-`;
let unitKerjaId: string | undefined;
let requestHeaders = new Headers();
mock.module('next/headers', () => ({ headers: async () => requestHeaders, cookies: async () => ({}) }));

// Route handler dijalankan langsung dalam proses, tanpa server Next atau peramban.
vi.stubEnv('AUTH_TRUST_HOST', 'true');
vi.stubEnv('AUTH_SECRET', 'kinara-test-session-secret-32-bytes');
// Harus tidak ada, bukan string kosong: Auth.js menilai '' sebagai host tidak tepercaya.
vi.stubEnv('AUTH_URL', undefined);
vi.stubEnv('NEXTAUTH_URL', undefined);
vi.stubEnv('REDIS_URL', '');
const { GET: getWebAuth, POST: postWebAuth } = await import('@/app/api/auth/[...nextauth]/route');
const { POST: postMobileLogin } = await import('@/app/api/v1/auth/login/route');
const { GET: getMe } = await import('@/app/api/v1/auth/me/route');

beforeAll(async () => {
  unitKerjaId = (await createTestUnitKerja(prisma)).id;
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await prisma.user.deleteMany({ where: { email: { startsWith: emailPrefix } } });
  if (unitKerjaId) await prisma.unitKerja.delete({ where: { id: unitKerjaId } });
  await prisma.$disconnect();
});

async function employee(status: 'AKTIF' | 'CUTI' = 'AKTIF') {
  const user = await createTestUser(prisma, { email: `${emailPrefix}${randomUUID()}@example.com` });
  await createTestPegawai(prisma, user.id, { status, unitKerjaId });
  return user;
}

const cookieHeader = (response: Response) => response.headers.getSetCookie().map((cookie) => cookie.split(';', 1)[0]).join('; ');

async function loginWeb(email: string) {
  const csrf = await getWebAuth(new Request(`${origin}/api/auth/csrf`) as NextRequest);
  const { csrfToken } = await csrf.json();
  return postWebAuth(new Request(`${origin}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { cookie: cookieHeader(csrf) },
    body: new URLSearchParams({ email, password: 'Test123!', csrfToken }),
  }) as NextRequest);
}

const loginMobile = (email: string) => postMobileLogin(new Request(`${origin}/api/v1/auth/login`, {
  method: 'POST',
  body: JSON.stringify({ email, password: 'Test123!' }),
}));

function authenticateWith(headers: HeadersInit) {
  requestHeaders = new Headers(headers);
  requestHeaders.set('host', 'localhost:3000');
  requestHeaders.set('x-forwarded-proto', 'http');
}

async function sessionsFor(email: string) {
  const web = await loginWeb(email);
  expect(web.headers.get('location')).toBe(origin);
  const mobile = await loginMobile(email);
  expect(mobile.status).toBe(200);
  const { data } = await mobile.json();
  return { cookie: cookieHeader(web), authorization: `Bearer ${data.token}` };
}

it.each(['AKTIF', 'CUTI'] as const)('menerima login web dan mobile untuk pegawai %s', async (status) => {
  const user = await employee(status);
  const sessions = await sessionsFor(user.email);

  for (const [header, value] of Object.entries(sessions)) {
    authenticateWith({ [header]: value });
    const profile = await getMe();
    expect(profile.status).toBe(200);
    expect(await profile.json()).toMatchObject({ data: { id: user.id, image: null } });
  }
});

it.each([
  ['PENSIUN', { pegawai: { update: { status: 'PENSIUN' } } }],
  ['PINDAH', { pegawai: { update: { status: 'PINDAH' } } }],
  ['NON_AKTIF', { pegawai: { update: { status: 'NON_AKTIF' } } }],
  ['pegawai dihapus', { pegawai: { update: { deletedAt: new Date() } } }],
  ['akun dihapus', { deletedAt: new Date() }],
  ['akun nonaktif', { isActive: false }],
] as const)('menolak login baru dan mencabut kedua sesi pada permintaan berikutnya saat %s', async (_case, data) => {
  const user = await employee('CUTI');
  const sessions = await sessionsFor(user.email);
  await prisma.user.update({ where: { id: user.id }, data });

  for (const [header, value] of Object.entries(sessions)) {
    authenticateWith({ [header]: value });
    expect((await getMe()).status).toBe(401);
  }
  expect(new URL((await loginWeb(user.email)).headers.get('location')!).searchParams.get('error')).toBe('CredentialsSignin');
  expect((await loginMobile(user.email)).status).toBe(401);
});

it('mendahulukan Bearer dan menolak Bearer tidak valid saat cookie masih sah', async () => {
  const webUser = await employee();
  const mobileUser = await employee('CUTI');
  const web = await loginWeb(webUser.email);
  const mobile = await loginMobile(mobileUser.email);
  const { data } = await mobile.json();
  const cookie = cookieHeader(web);

  authenticateWith({ cookie });
  expect(await (await getMe()).json()).toMatchObject({ data: { id: webUser.id } });
  authenticateWith({ cookie, authorization: `Bearer ${data.token}` });
  expect(await (await getMe()).json()).toMatchObject({ data: { id: mobileUser.id } });
  authenticateWith({ cookie, authorization: 'Bearer invalid' });
  await expect(getMe()).rejects.toThrow();
});
