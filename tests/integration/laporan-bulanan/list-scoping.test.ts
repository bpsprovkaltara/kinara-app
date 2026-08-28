/**
 * Integration: GET /api/v1/laporan-bulanan — clamp scope server-side (IDOR).
 * Route handler dipanggil langsung dengan auth di-mock + PostgreSQL nyata
 * (kinara_test): anggota tidak boleh melihat laporan pegawai/tim lain baik
 * via default, ?pegawaiId, maupun ?timId; ketua hanya tim yang dipimpin;
 * admin melihat semua.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  cleanupLaporanBulananTestData,
  cleanupTestData,
  createTestPegawai,
  createTestTim,
  createTestUnitKerja,
  createTestUser,
} from '../../utils/test-helpers';

vi.mock('@/infrastructure/auth/auth', () => ({
  auth: vi.fn(),
}));

const prisma = new PrismaClient();

const TAHUN = 2031;
const BULAN = 7;

type TestPegawai = {
  id: string;
  userId: string;
  role: string;
  unitKerja: { id: string; code: string; name: string };
};

type Fixture = {
  admin: TestPegawai;
  ketuaA: TestPegawai;
  anggotaA: TestPegawai;
  ketuaB: TestPegawai;
  pegawaiB: TestPegawai;
  timAId: string;
  timBId: string;
  laporanTimAId: string;
  laporanTimBId: string;
  laporanKetuaAId: string;
  laporanAnggotaAId: string;
  laporanPegawaiBId: string;
};

let auth: ReturnType<typeof vi.fn>;
let GET: (req: NextRequest) => Promise<{ status: number; json: () => Promise<unknown> }>;
let fx: Fixture;

function sessionFor(pegawai: TestPegawai) {
  return {
    user: {
      id: pegawai.userId,
      email: `scope-${pegawai.id}@example.com`,
      name: 'Scope Pegawai',
      pegawai: {
        id: pegawai.id,
        nip: '199001012020121001',
        namaLengkap: 'Scope Pegawai',
        jabatan: 'Statistisi',
        role: pegawai.role,
        unitKerja: pegawai.unitKerja,
      },
    },
  };
}

async function createPegawaiFixture(
  key: string,
  unitKerjaId: string,
  unitKerja: TestPegawai['unitKerja'],
  role: string,
): Promise<TestPegawai> {
  const user = await createTestUser(prisma, {
    email: `scope-lap-${key}@example.com`,
    name: `Scope Lap ${key}`,
  });
  const pegawai = await createTestPegawai(prisma, user.id, {
    unitKerjaId,
    role,
    nip: `9900000000000${key.padStart(3, '0')}`,
    email: `scope-lap-pegawai-${key}@example.com`,
    namaLengkap: `Pegawai Scope Lap ${key}`,
  });

  return { id: pegawai.id, userId: user.id, role, unitKerja };
}

async function createLaporan(data: {
  scope: 'TIM' | 'PEGAWAI';
  timId?: string;
  pegawaiId?: string;
  judul: string;
}) {
  return prisma.laporanBulanan.create({
    data: {
      scope: data.scope,
      timId: data.timId ?? null,
      pegawaiId: data.pegawaiId ?? null,
      tahun: TAHUN,
      bulan: BULAN,
      judul: data.judul,
      snapshot: {},
    },
  });
}

async function setupFixture(): Promise<Fixture> {
  const unit = await createTestUnitKerja(prisma, {
    code: 'SCOPE-LAP',
    name: 'Scope Unit Laporan',
  });
  const unitSession = { id: unit.id, code: unit.code, name: unit.name };

  const admin = await createPegawaiFixture('01', unit.id, unitSession, 'PPK');
  const ketuaA = await createPegawaiFixture('02', unit.id, unitSession, 'PEGAWAI');
  const anggotaA = await createPegawaiFixture('03', unit.id, unitSession, 'PEGAWAI');
  const ketuaB = await createPegawaiFixture('04', unit.id, unitSession, 'PEGAWAI');
  const pegawaiB = await createPegawaiFixture('05', unit.id, unitSession, 'PEGAWAI');

  const timA = await createTestTim(prisma, { name: 'Scope Tim Laporan A' });
  const timB = await createTestTim(prisma, { name: 'Scope Tim Laporan B' });
  await prisma.anggotaTim.createMany({
    data: [
      { timId: timA.id, pegawaiId: ketuaA.id, isKetua: true },
      { timId: timA.id, pegawaiId: anggotaA.id, isKetua: false },
      { timId: timB.id, pegawaiId: ketuaB.id, isKetua: true },
      { timId: timB.id, pegawaiId: pegawaiB.id, isKetua: false },
    ],
  });

  const laporanTimA = await createLaporan({
    scope: 'TIM',
    timId: timA.id,
    judul: 'Laporan Scope Tim A',
  });
  const laporanTimB = await createLaporan({
    scope: 'TIM',
    timId: timB.id,
    judul: 'Laporan Scope Tim B',
  });
  const laporanKetuaA = await createLaporan({
    scope: 'PEGAWAI',
    pegawaiId: ketuaA.id,
    judul: 'Laporan Scope Ketua A',
  });
  const laporanAnggotaA = await createLaporan({
    scope: 'PEGAWAI',
    pegawaiId: anggotaA.id,
    judul: 'Laporan Scope Anggota A',
  });
  const laporanPegawaiB = await createLaporan({
    scope: 'PEGAWAI',
    pegawaiId: pegawaiB.id,
    judul: 'Laporan Scope Pegawai B',
  });

  return {
    admin,
    ketuaA,
    anggotaA,
    ketuaB,
    pegawaiB,
    timAId: timA.id,
    timBId: timB.id,
    laporanTimAId: laporanTimA.id,
    laporanTimBId: laporanTimB.id,
    laporanKetuaAId: laporanKetuaA.id,
    laporanAnggotaAId: laporanAnggotaA.id,
    laporanPegawaiBId: laporanPegawaiB.id,
  };
}

async function getJson(path: string, session: unknown) {
  auth.mockResolvedValue(session);
  const res = await GET(new NextRequest(`http://localhost${path}`));
  const json = (await res.json()) as {
    success?: boolean;
    code?: string;
    total?: number;
    data?: Array<{ id: string }>;
  };
  return { res, json } as const;
}

function idsOf(json: { data?: Array<{ id: string }> }): string[] {
  return (json.data ?? []).map((item) => item.id);
}

function expectOnlyIds(actual: string[], expected: string[]) {
  expect(new Set(actual)).toEqual(new Set(expected));
}

describe('GET /api/v1/laporan-bulanan — list scoping (IDOR clamp)', () => {
  beforeAll(async () => {
    const authMod = await import('@/infrastructure/auth/auth');
    auth = vi.mocked(authMod.auth);
    const routeMod = await import('@/app/api/v1/laporan-bulanan/route');
    GET = routeMod.GET;

    await cleanupLaporanBulananTestData(prisma);
    await cleanupTestData(prisma);
    fx = await setupFixture();
  });

  afterAll(async () => {
    await cleanupLaporanBulananTestData(prisma);
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('anggota default hanya melihat laporan miliknya sendiri', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?tahun=${TAHUN}`,
      sessionFor(fx.anggotaA),
    );

    expect(res.status).toBe(200);
    expectOnlyIds(idsOf(json), [fx.laporanAnggotaAId]);
    expect(json.total).toBe(1);
  });

  it('anggota tidak bisa mengintip laporan pegawai lain via ?pegawaiId', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?pegawaiId=${fx.pegawaiB.id}`,
      sessionFor(fx.anggotaA),
    );

    expect(res.status).toBe(403);
    expect(json.code).toBe('AUTHORIZATION_ERROR');
  });

  it('anggota tidak bisa mengintip laporan tim lain via ?timId', async () => {
    const timLain = await getJson(
      `/api/v1/laporan-bulanan?timId=${fx.timBId}`,
      sessionFor(fx.anggotaA),
    );
    const timSendiri = await getJson(
      `/api/v1/laporan-bulanan?timId=${fx.timAId}`,
      sessionFor(fx.anggotaA),
    );

    // Hanya ketua tim ybs yang boleh memfilter tim itu — anggota pun ditolak.
    expect(timLain.res.status).toBe(403);
    expect(timSendiri.res.status).toBe(403);
  });

  it('ketua default melihat laporan miliknya + laporan tim yang dipimpin', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?tahun=${TAHUN}`,
      sessionFor(fx.ketuaA),
    );

    expect(res.status).toBe(200);
    expectOnlyIds(idsOf(json), [fx.laporanKetuaAId, fx.laporanTimAId]);
    expect(json.total).toBe(2);
  });

  it('ketua boleh memfilter tim yang dipimpinnya', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?timId=${fx.timAId}`,
      sessionFor(fx.ketuaA),
    );

    expect(res.status).toBe(200);
    expectOnlyIds(idsOf(json), [fx.laporanTimAId]);
  });

  it('ketua tidak boleh memfilter tim lain', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?timId=${fx.timBId}`,
      sessionFor(fx.ketuaA),
    );

    expect(res.status).toBe(403);
    expect(json.code).toBe('AUTHORIZATION_ERROR');
  });

  it('ketua boleh melihat laporan anggotanya via ?pegawaiId', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?pegawaiId=${fx.anggotaA.id}`,
      sessionFor(fx.ketuaA),
    );

    expect(res.status).toBe(200);
    expectOnlyIds(idsOf(json), [fx.laporanAnggotaAId]);
  });

  it('admin melihat semua laporan', async () => {
    const { res, json } = await getJson(
      `/api/v1/laporan-bulanan?tahun=${TAHUN}`,
      sessionFor(fx.admin),
    );

    expect(res.status).toBe(200);
    expectOnlyIds(idsOf(json), [
      fx.laporanTimAId,
      fx.laporanTimBId,
      fx.laporanKetuaAId,
      fx.laporanAnggotaAId,
      fx.laporanPegawaiBId,
    ]);
    expect(json.total).toBe(5);
  });
});
