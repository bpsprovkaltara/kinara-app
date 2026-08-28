/**
 * Otorisasi objek bahan + membership check list-by-parent (HTTP layer).
 * Memanggil route handler Next.js dengan auth mock + PostgreSQL kinara_test.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  createTestUser,
  cleanupTestData,
} from '../utils/test-helpers';

vi.mock('@/infrastructure/auth/auth', () => ({
  auth: vi.fn(),
}));

const prisma = new PrismaClient();

type Fx = {
  ketuaUserId: string;
  ketuaPegawaiId: string;
  creatorUserId: string;
  creatorPegawaiId: string;
  outsiderUserId: string;
  outsiderPegawaiId: string;
  unitKerjaId: string;
  timId: string;
  kegiatanId: string;
  bahanPersonalId: string;
  bahanUnitId: string;
};

let fx: Fx;
let auth: ReturnType<typeof vi.fn>;
let getBahan: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number }>;
let patchBahan: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number }>;
let deleteBahan: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number }>;
let getTimBahan: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number }>;
let getKegiatanRkAnggota: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number }>;

function sessionFor(pegawaiId: string, userId: string, role = 'PEGAWAI') {
  return {
    user: {
      id: userId,
      email: 'test@example.com',
      name: 'Test User',
      pegawai: {
        id: pegawaiId,
        nip: '199001012020121001',
        namaLengkap: 'Test',
        jabatan: 'Statistisi',
        role,
      },
    },
  };
}

async function setupFx(): Promise<Fx> {
  const h = await createTestHierarchy(prisma);

  // Creator bahan: anggota biasa (non-ketua, non-admin) tim.
  const creatorUser = await createTestUser(prisma);
  const creatorPegawai = await createTestPegawai(prisma, creatorUser.id, {
    unitKerjaId: h.unitKerja.id,
    role: 'PEGAWAI',
  });
  await prisma.anggotaTim.create({
    data: { timId: h.tim.id, pegawaiId: creatorPegawai.id, isKetua: false },
  });

  // Pegawai luar: bukan anggota tim mana pun.
  const outsiderUser = await createTestUser(prisma);
  const outsiderPegawai = await createTestPegawai(prisma, outsiderUser.id, {
    unitKerjaId: h.unitKerja.id,
    role: 'PEGAWAI',
  });

  const bahanPersonal = await prisma.bahan.create({
    data: {
      unitKerjaId: h.unitKerja.id,
      judul: 'Test Bahan Personal Authz',
      scope: 'PERSONAL',
      createdById: creatorUser.id,
    },
  });
  const bahanUnit = await prisma.bahan.create({
    data: {
      unitKerjaId: h.unitKerja.id,
      judul: 'Test Bahan Unit Authz',
      scope: 'UNIT',
      createdById: creatorUser.id,
    },
  });
  await prisma.timBahan.create({
    data: { timId: h.tim.id, bahanId: bahanUnit.id, addedById: creatorUser.id },
  });

  const kegiatan = await prisma.kegiatan.create({
    data: {
      proyekId: h.proyek.id,
      code: 'KEG-BAHAN-AUTHZ',
      name: 'Kegiatan Bahan Authz Test',
    },
  });

  return {
    ketuaUserId: h.user.id,
    ketuaPegawaiId: h.pegawai.id,
    creatorUserId: creatorUser.id,
    creatorPegawaiId: creatorPegawai.id,
    outsiderUserId: outsiderUser.id,
    outsiderPegawaiId: outsiderPegawai.id,
    unitKerjaId: h.unitKerja.id,
    timId: h.tim.id,
    kegiatanId: kegiatan.id,
    bahanPersonalId: bahanPersonal.id,
    bahanUnitId: bahanUnit.id,
  };
}

function req(url: string, method = 'GET', body?: unknown) {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Bahan authorization (HTTP)', () => {
  beforeAll(async () => {
    const authMod = await import('@/infrastructure/auth/auth');
    auth = vi.mocked(authMod.auth);

    const bahanIdMod = await import('@/app/api/v1/bahan/[id]/route');
    const timBahanMod = await import('@/app/api/v1/tim/[id]/bahan/route');
    const rkAnggotaMod = await import('@/app/api/v1/kegiatan/[id]/rk-anggota/route');

    getBahan = bahanIdMod.GET;
    patchBahan = bahanIdMod.PATCH;
    deleteBahan = bahanIdMod.DELETE;
    getTimBahan = timBahanMod.GET;
    getKegiatanRkAnggota = rkAnggotaMod.GET;

    await cleanupTestData(prisma);
    fx = await setupFx();
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('GET /bahan/[id] PERSONAL ditolak untuk pegawai luar (403)', async () => {
    auth.mockResolvedValue(sessionFor(fx.outsiderPegawaiId, fx.outsiderUserId));
    const res = await getBahan(req(`http://localhost/api/v1/bahan/${fx.bahanPersonalId}`), {
      params: Promise.resolve({ id: fx.bahanPersonalId }),
    });
    expect(res.status).toBe(403);
  });

  it('PATCH /bahan/[id] PERSONAL ditolak untuk pegawai luar (403)', async () => {
    auth.mockResolvedValue(sessionFor(fx.outsiderPegawaiId, fx.outsiderUserId));
    const res = await patchBahan(
      req(`http://localhost/api/v1/bahan/${fx.bahanPersonalId}`, 'PATCH', {
        judul: 'Test Bahan Personal Dirampas',
      }),
      { params: Promise.resolve({ id: fx.bahanPersonalId }) },
    );
    expect(res.status).toBe(403);
  });

  it('DELETE /bahan/[id] PERSONAL ditolak untuk pegawai luar (403)', async () => {
    auth.mockResolvedValue(sessionFor(fx.outsiderPegawaiId, fx.outsiderUserId));
    const res = await deleteBahan(req(`http://localhost/api/v1/bahan/${fx.bahanPersonalId}`, 'DELETE'), {
      params: Promise.resolve({ id: fx.bahanPersonalId }),
    });
    expect(res.status).toBe(403);
  });

  it('PATCH /bahan/[id] milik sendiri diizinkan untuk creator (200)', async () => {
    auth.mockResolvedValue(sessionFor(fx.creatorPegawaiId, fx.creatorUserId));
    const res = await patchBahan(
      req(`http://localhost/api/v1/bahan/${fx.bahanPersonalId}`, 'PATCH', {
        judul: 'Test Bahan Personal Revisi',
      }),
      { params: Promise.resolve({ id: fx.bahanPersonalId }) },
    );
    expect(res.status).toBe(200);
  });

  it('GET /bahan/[id] UNIT diizinkan untuk anggota tim ter-link (200)', async () => {
    // Ketua tim adalah anggota tim yang sama dengan link bahan UNIT.
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId, 'PPK'));
    const res = await getBahan(req(`http://localhost/api/v1/bahan/${fx.bahanUnitId}`), {
      params: Promise.resolve({ id: fx.bahanUnitId }),
    });
    expect(res.status).toBe(200);
  });

  it('GET /bahan/[id] bahan tidak ada mengembalikan 404', async () => {
    auth.mockResolvedValue(sessionFor(fx.outsiderPegawaiId, fx.outsiderUserId));
    const missingId = '00000000-0000-4000-8000-000000000000';
    const res = await getBahan(req(`http://localhost/api/v1/bahan/${missingId}`), {
      params: Promise.resolve({ id: missingId }),
    });
    expect(res.status).toBe(404);
  });

  it('GET /tim/[id]/bahan diizinkan untuk anggota tim (200)', async () => {
    auth.mockResolvedValue(sessionFor(fx.creatorPegawaiId, fx.creatorUserId));
    const res = await getTimBahan(req(`http://localhost/api/v1/tim/${fx.timId}/bahan`), {
      params: Promise.resolve({ id: fx.timId }),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; data: unknown[] };
    expect(json.success).toBe(true);
    expect(json.data.length).toBeGreaterThan(0);
  });

  it('GET /tim/[id]/bahan ditolak untuk pegawai luar (403)', async () => {
    auth.mockResolvedValue(sessionFor(fx.outsiderPegawaiId, fx.outsiderUserId));
    const res = await getTimBahan(req(`http://localhost/api/v1/tim/${fx.timId}/bahan`), {
      params: Promise.resolve({ id: fx.timId }),
    });
    expect(res.status).toBe(403);
  });

  it('GET /kegiatan/[id]/rk-anggota ditolak untuk pegawai luar (403)', async () => {
    auth.mockResolvedValue(sessionFor(fx.outsiderPegawaiId, fx.outsiderUserId));
    const res = await getKegiatanRkAnggota(
      req(`http://localhost/api/v1/kegiatan/${fx.kegiatanId}/rk-anggota`),
      { params: Promise.resolve({ id: fx.kegiatanId }) },
    );
    expect(res.status).toBe(403);
  });

  it('GET /kegiatan/[id]/rk-anggota diizinkan untuk anggota tim proyek (200)', async () => {
    auth.mockResolvedValue(sessionFor(fx.creatorPegawaiId, fx.creatorUserId));
    const res = await getKegiatanRkAnggota(
      req(`http://localhost/api/v1/kegiatan/${fx.kegiatanId}/rk-anggota`),
      { params: Promise.resolve({ id: fx.kegiatanId }) },
    );
    expect(res.status).toBe(200);
  });
});
