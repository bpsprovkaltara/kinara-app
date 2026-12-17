/**
 * HTTP layer — invokes Next.js route handlers with mocked auth + real PostgreSQL
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  createTestUser,
  cleanupTestData,
} from '../../utils/test-helpers';
import { getWeekBounds } from '@/shared/utils/siklus-dates';
import { addTeamMembership } from '@/application/services/team-membership-writer';

vi.mock('@/infrastructure/auth/auth', () => ({
  auth: vi.fn(),
}));

const prisma = new PrismaClient();

type Fx = {
  ketuaUserId: string;
  ketuaPegawaiId: string;
  anggotaPegawaiId: string;
  anggotaTanpaRkPegawaiId: string;
  timId: string;
  periodeId: string;
  rkAnggotaId: string;
  proyekId: string;
  kegiatanId: string;
  siklusId?: string;
  usulanId?: string;
};

let fx: Fx;
let auth: ReturnType<typeof vi.fn>;
let getKategori: (req: NextRequest) => Promise<{ status: number; json: () => Promise<unknown> }>;
let listSiklus: (req: NextRequest) => Promise<{ status: number; json: () => Promise<unknown> }>;
let createSiklus: (req: NextRequest) => Promise<{ status: number; json: () => Promise<unknown> }>;
let releaseSiklus: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number; json: () => Promise<unknown> }>;
let proposeAktivitas: (req: NextRequest) => Promise<{ status: number; json: () => Promise<unknown> }>;
let approveProposal: (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number; json: () => Promise<unknown> }>;
let bulkCreateAktivitas: (
  req: NextRequest,
) => Promise<{ status: number; json: () => Promise<unknown> }>;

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
  const anggotaUser = await createTestUser(prisma);
  const anggotaPegawai = await createTestPegawai(prisma, anggotaUser.id, {
    unitKerjaId: h.unitKerja.id,
    role: 'PEGAWAI',
  });
  await addTeamMembership(prisma, { timId: h.tim.id, pegawaiId: anggotaPegawai.id, isKetua: false });
  const anggotaTanpaRkUser = await createTestUser(prisma);
  const anggotaTanpaRkPegawai = await createTestPegawai(prisma, anggotaTanpaRkUser.id, {
    unitKerjaId: h.unitKerja.id,
    role: 'PEGAWAI',
  });
  await addTeamMembership(prisma, { timId: h.tim.id, pegawaiId: anggotaTanpaRkPegawai.id, isKetua: false });
  const rkAnggota = await prisma.rKAnggota.create({
    data: {
      proyekId: h.proyek.id,
      code: 'RK-HTTP',
      name: 'RK HTTP Test',
      status: 'DRAFT',
      anggota: { create: { pegawaiId: anggotaPegawai.id } },
    },
  });
  const kegiatan = await prisma.kegiatan.create({
    data: {
      proyekId: h.proyek.id,
      code: 'KEG-HTTP',
      name: 'Kegiatan HTTP Test',
    },
  });
  return {
    ketuaUserId: h.user.id,
    ketuaPegawaiId: h.pegawai.id,
    anggotaPegawaiId: anggotaPegawai.id,
    anggotaTanpaRkPegawaiId: anggotaTanpaRkPegawai.id,
    timId: h.tim.id,
    periodeId: h.periode.id,
    rkAnggotaId: rkAnggota.id,
    proyekId: h.proyek.id,
    kegiatanId: kegiatan.id,
  };
}

describe('Penugasan API routes (HTTP)', () => {
  beforeAll(async () => {
    const authMod = await import('@/infrastructure/auth/auth');
    auth = mocked(authMod.auth);

    const kategoriMod = await import('@/app/api/v1/kategori-pekerjaan/route');
    const siklusMod = await import('@/app/api/v1/siklus-penugasan/route');
    const releaseMod = await import('@/app/api/v1/siklus-penugasan/[id]/release/route');
    const proposeMod = await import('@/app/api/v1/aktivitas/propose/route');
    const approveMod = await import('@/app/api/v1/aktivitas/[id]/approve-proposal/route');
    const bulkMod = await import('@/app/api/v1/aktivitas/bulk/route');

    getKategori = kategoriMod.GET;
    listSiklus = siklusMod.GET;
    createSiklus = siklusMod.POST;
    releaseSiklus = releaseMod.POST;
    proposeAktivitas = proposeMod.POST;
    approveProposal = approveMod.POST;
    bulkCreateAktivitas = bulkMod.POST;

    await cleanupTestData(prisma);
    fx = await setupFx();
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('GET /kategori-pekerjaan returns 200', async () => {
    auth.mockResolvedValue(sessionFor(fx.anggotaPegawaiId, fx.ketuaUserId));
    const res = await getKategori(new NextRequest('http://localhost/api/v1/kategori-pekerjaan'));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; data: unknown[] };
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
  });

  it('POST /siklus-penugasan creates siklus (ketua)', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const { start, end } = getWeekBounds(new Date('2026-09-01'));
    const res = await createSiklus(
      new NextRequest('http://localhost/api/v1/siklus-penugasan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timId: fx.timId,
          periodeKinerjaId: fx.periodeId,
          jenis: 'MINGGUAN',
          startDate: start.toISOString().slice(0, 10),
          endDate: end.toISOString().slice(0, 10),
        }),
      }),
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { status: string; id: string } };
    expect(json.data.status).toBe('DRAFT');
    fx.siklusId = json.data.id;
  });

  it('POST /siklus-penugasan/[id]/release', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await releaseSiklus(
      new NextRequest('http://localhost/api/v1/siklus-penugasan/x/release', {
        method: 'POST',
      }),
      { params: Promise.resolve({ id: fx.siklusId! }) },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { status: string } };
    expect(json.data.status).toBe('DIRILIS');
  });

  it('POST /aktivitas/propose (anggota)', async () => {
    auth.mockResolvedValue(sessionFor(fx.anggotaPegawaiId, fx.ketuaUserId));
    const res = await proposeAktivitas(
      new NextRequest('http://localhost/api/v1/aktivitas/propose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rkAnggotaId: fx.rkAnggotaId,
          siklusId: fx.siklusId,
          name: 'Usulan via HTTP test',
        }),
      }),
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      data: { origin: string; approvalStatus: string; id: string };
    };
    expect(json.data.origin).toBe('BOTTOM_UP');
    expect(json.data.approvalStatus).toBe('USULAN');
    fx.usulanId = json.data.id;
  });

  it('POST /aktivitas/[id]/approve-proposal (ketua)', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await approveProposal(
      new NextRequest('http://localhost/api/v1/aktivitas/x/approve-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siklusId: fx.siklusId }),
      }),
      { params: Promise.resolve({ id: fx.usulanId! }) },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { approvalStatus: string } };
    expect(json.data.approvalStatus).toBe('DISETUJUI');
  });

  it('POST /aktivitas/bulk auto-creates RK Anggota for same-team target pegawai', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await bulkCreateAktivitas(
      new NextRequest('http://localhost/api/v1/aktivitas/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: [
            {
              pegawaiId: fx.anggotaTanpaRkPegawaiId,
              kegiatanId: fx.kegiatanId,
              name: 'Delegasi otomatis RK Anggota',
            },
          ],
        }),
      }),
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { rkAnggotaId: string; kegiatanId: string }[] };
    expect(json.data).toHaveLength(1);
    expect(json.data[0].kegiatanId).toBe(fx.kegiatanId);

    const rk = await prisma.rKAnggota.findFirst({
      where: {
        proyekId: fx.proyekId,
        anggota: { some: { pegawaiId: fx.anggotaTanpaRkPegawaiId, deletedAt: null } },
        deletedAt: null,
      },
      include: { anggota: true },
    });
    expect(rk).not.toBeNull();
    expect(json.data[0].rkAnggotaId).toBe(rk?.id);
  });

  it('POST /aktivitas/bulk is idempotent for identical task signatures', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const body = {
      tasks: [
        {
          rkAnggotaId: fx.rkAnggotaId,
          kegiatanId: fx.kegiatanId,
          siklusId: fx.siklusId,
          name: 'Delegasi idempoten HTTP test',
        },
      ],
    };

    const first = await bulkCreateAktivitas(
      new NextRequest('http://localhost/api/v1/aktivitas/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
    const second = await bulkCreateAktivitas(
      new NextRequest('http://localhost/api/v1/aktivitas/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const count = await prisma.aktivitas.count({
      where: {
        rkAnggotaId: fx.rkAnggotaId,
        kegiatanId: fx.kegiatanId,
        siklusId: fx.siklusId,
        name: 'Delegasi idempoten HTTP test',
        deletedAt: null,
      },
    });
    expect(count).toBe(1);
  });

  it('POST /aktivitas/bulk rejects dueDate outside selected siklus range', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await bulkCreateAktivitas(
      new NextRequest('http://localhost/api/v1/aktivitas/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: [
            {
              rkAnggotaId: fx.rkAnggotaId,
              kegiatanId: fx.kegiatanId,
              siklusId: fx.siklusId,
              name: 'Delegasi dueDate luar siklus',
              dueDate: '2099-01-01',
            },
          ],
        }),
      }),
    );

    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain('rentang siklus');
  });

  it('POST /aktivitas/bulk rejects auto-RK target outside the kegiatan team', async () => {
    const outsideUser = await createTestUser(prisma);
    const outsidePegawai = await createTestPegawai(prisma, outsideUser.id);

    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await bulkCreateAktivitas(
      new NextRequest('http://localhost/api/v1/aktivitas/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: [
            {
              pegawaiId: outsidePegawai.id,
              kegiatanId: fx.kegiatanId,
              name: 'Delegasi anggota luar tim',
            },
          ],
        }),
      }),
    );

    expect(res.status).toBe(403);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain('anggota aktif pada tim kegiatan');
  });

  it('GET /siklus-penugasan lists by tim', async () => {
    auth.mockResolvedValue(sessionFor(fx.ketuaPegawaiId, fx.ketuaUserId));
    const res = await listSiklus(
      new NextRequest(`http://localhost/api/v1/siklus-penugasan?timId=${fx.timId}`),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { total: number };
    expect(json.total).toBeGreaterThan(0);
  });

  it('GET /siklus-penugasan rejects non-member access to another tim', async () => {
    const outsideUser = await createTestUser(prisma);
    const outsidePegawai = await createTestPegawai(prisma, outsideUser.id);

    auth.mockResolvedValue(sessionFor(outsidePegawai.id, outsideUser.id));
    const res = await listSiklus(
      new NextRequest(`http://localhost/api/v1/siklus-penugasan?timId=${fx.timId}`),
    );

    expect(res.status).toBe(403);
  });
});
