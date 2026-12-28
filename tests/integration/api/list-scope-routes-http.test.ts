/**
 * HTTP list scoping — invokes Next.js route handlers with mocked auth + real PostgreSQL.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  cleanupTestData,
  createTestPegawai,
  createTestPeriode,
  createTestTim,
  createTestUnitKerja,
  createTestUser,
} from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';

vi.mock('@/infrastructure/auth/auth', () => ({
  auth: vi.fn(),
}));

const prisma = new PrismaClient();

type RouteHandler = (req: NextRequest) => Promise<{ status: number; json: () => Promise<unknown> }>;
type DetailRouteHandler = (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) => Promise<{ status: number; json: () => Promise<unknown> }>;

type TestPegawai = {
  id: string;
  userId: string;
  unitKerja: { id: string; code: string; name: string };
  role: string;
};

type ScopeFixture = {
  admin: TestPegawai;
  atasanA: TestPegawai;
  pegawaiA: TestPegawai;
  pegawaiB: TestPegawai;
  proyekAId: string;
  proyekBId: string;
  rkKetuaAId: string;
  rkKetuaBId: string;
  rkAnggotaAId: string;
  rkAnggotaBId: string;
  kegiatanAId: string;
  kegiatanBId: string;
  aktivitasAId: string;
  aktivitasBId: string;
};

let auth: ReturnType<typeof vi.fn>;
let getProyek: RouteHandler;
let getProyekDetail: DetailRouteHandler;
let getRKAnggota: RouteHandler;
let getRKAnggotaDetail: DetailRouteHandler;
let getKegiatan: RouteHandler;
let getKegiatanDetail: DetailRouteHandler;
let getAktivitas: RouteHandler;
let getAktivitasDetail: DetailRouteHandler;
let getRKKetua: RouteHandler;
let getRKKetuaDetail: DetailRouteHandler;
let getPegawai: RouteHandler;
let fx: ScopeFixture;

function sessionFor(pegawai: TestPegawai) {
  return {
    user: {
      id: pegawai.userId,
      email: `${pegawai.id}@example.com`,
      name: pegawai.role,
      pegawai: {
        id: pegawai.id,
        nip: '199001012020121001',
        namaLengkap: pegawai.role,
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
    email: `scope-${key}@example.com`,
    name: `Scope ${key}`,
  });
  const pegawai = await createTestPegawai(prisma, user.id, {
    unitKerjaId,
    role,
    nip: `99000000000000${key.padStart(2, '0')}`,
    email: `scope-pegawai-${key}@example.com`,
    namaLengkap: `Pegawai Scope ${key}`,
  });

  return {
    id: pegawai.id,
    userId: user.id,
    unitKerja,
    role,
  };
}

async function createProjectTree({
  suffix,
  unitKerjaId,
  periodeId,
  pegawaiId,
}: {
  suffix: 'A' | 'B';
  unitKerjaId: string;
  periodeId: string;
  pegawaiId: string;
}) {
  const tim = await createTestTim(prisma, {
    name: `Scope Tim ${suffix}`,
    unitKerjaId,
    periodeId,
  });
  await addTeamMembership(prisma, { timId: tim.id, pegawaiId, isKetua: true });
  const iku = await prisma.iKU.create({
    data: {
      periodeId,
      timId: tim.id,
      unitKerjaId,
      code: `IKU-SCOPE-${suffix}`,
      name: `IKU Scope ${suffix}`,
      target: 100,
      sortOrder: suffix === 'A' ? 1 : 2,
    },
  });
  const rkKetua = await prisma.rKKetua.create({
    data: {
      ikuId: iku.id,
      timId: tim.id,
      code: `RKK-SCOPE-${suffix}`,
      name: `RK Ketua Scope ${suffix}`,
      status: 'DRAFT',
    },
  });
  const proyek = await prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      code: `PRJ-SCOPE-${suffix}`,
      name: `Proyek Scope ${suffix}`,
      status: 'BERJALAN',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      pics: { create: { pegawaiId, isPrimary: true } },
    },
  });
  const rkAnggota = await prisma.rKAnggota.create({
    data: {
      proyekId: proyek.id,
      code: `RKA-SCOPE-${suffix}`,
      name: `RK Anggota Scope ${suffix}`,
      status: 'DRAFT',
      anggota: { create: { pegawaiId } },
    },
  });
  const kegiatan = await prisma.kegiatan.create({
    data: {
      proyekId: proyek.id,
      code: `KEG-SCOPE-${suffix}`,
      name: `Kegiatan Scope ${suffix}`,
    },
  });
  const aktivitas = await prisma.aktivitas.create({
    data: {
      rkAnggotaId: rkAnggota.id,
      kegiatanId: kegiatan.id,
      code: `ACT-SCOPE-${suffix}`,
      name: `Aktivitas Scope ${suffix}`,
      status: 'TODO',
    },
  });

  return {
    proyekId: proyek.id,
    rkKetuaId: rkKetua.id,
    rkAnggotaId: rkAnggota.id,
    kegiatanId: kegiatan.id,
    aktivitasId: aktivitas.id,
  };
}

async function setupFixture(): Promise<ScopeFixture> {
  const unitA = await createTestUnitKerja(prisma, {
    code: 'SCOPE-A',
    name: 'Scope Unit A',
  });
  const unitB = await createTestUnitKerja(prisma, {
    code: 'SCOPE-B',
    name: 'Scope Unit B',
  });
  const unitASession = { id: unitA.id, code: unitA.code, name: unitA.name };
  const unitBSession = { id: unitB.id, code: unitB.code, name: unitB.name };
  const admin = await createPegawaiFixture('01', unitA.id, unitASession, 'KEPALA');
  // Atasan langsung di unit A tanpa keterlibatan tim/proyek. Sejak ATASAN dihapus
  // (ADR 0010) ia tidak lagi mendapat scope seluruh unit.
  const atasanA = await createPegawaiFixture('02', unitA.id, unitASession, 'PEGAWAI');
  const pegawaiA = await createPegawaiFixture('03', unitA.id, unitASession, 'PEGAWAI');
  const pegawaiB = await createPegawaiFixture('04', unitB.id, unitBSession, 'PEGAWAI');
  const periode = await createTestPeriode(prisma, {
    name: 'Scope Tahun 2026',
    year: 2026,
    status: 'AKTIF',
    isActive: true,
  });
  const treeA = await createProjectTree({
    suffix: 'A',
    unitKerjaId: unitA.id,
    periodeId: periode.id,
    pegawaiId: pegawaiA.id,
  });
  const treeB = await createProjectTree({
    suffix: 'B',
    unitKerjaId: unitB.id,
    periodeId: periode.id,
    pegawaiId: pegawaiB.id,
  });

  return {
    admin,
    atasanA,
    pegawaiA,
    pegawaiB,
    proyekAId: treeA.proyekId,
    proyekBId: treeB.proyekId,
    rkKetuaAId: treeA.rkKetuaId,
    rkKetuaBId: treeB.rkKetuaId,
    rkAnggotaAId: treeA.rkAnggotaId,
    rkAnggotaBId: treeB.rkAnggotaId,
    kegiatanAId: treeA.kegiatanId,
    kegiatanBId: treeB.kegiatanId,
    aktivitasAId: treeA.aktivitasId,
    aktivitasBId: treeB.aktivitasId,
  };
}

async function getJson(handler: RouteHandler, path: string, session: unknown) {
  auth.mockResolvedValue(session);
  const res = await handler(new NextRequest(`http://localhost${path}`));
  const json = await res.json();
  return { res, json } as const;
}

async function getDetailJson(handler: DetailRouteHandler, path: string, id: string, session: unknown) {
  auth.mockResolvedValue(session);
  const res = await handler(new NextRequest(`http://localhost${path}`), {
    params: Promise.resolve({ id }),
  });
  const json = await res.json();
  return { res, json } as const;
}

function idsFrom(json: unknown): string[] {
  return ((json as { data?: Array<{ id: string }> }).data ?? []).map((item) => item.id);
}

function expectOnlyIds(actual: string[], expected: string[]) {
  expect(new Set(actual)).toEqual(new Set(expected));
}

describe('Role-based list API scoping (HTTP)', () => {
  beforeAll(async () => {
    const authMod = await import('@/infrastructure/auth/auth');
    auth = vi.mocked(authMod.auth);
    const proyekMod = await import('@/app/api/v1/proyek/route');
    const proyekDetailMod = await import('@/app/api/v1/proyek/[id]/route');
    const rkAnggotaMod = await import('@/app/api/v1/rk-anggota/route');
    const rkAnggotaDetailMod = await import('@/app/api/v1/rk-anggota/[id]/route');
    const kegiatanMod = await import('@/app/api/v1/kegiatan/route');
    const kegiatanDetailMod = await import('@/app/api/v1/kegiatan/[id]/route');
    const aktivitasMod = await import('@/app/api/v1/aktivitas/route');
    const aktivitasDetailMod = await import('@/app/api/v1/aktivitas/[id]/route');
    const rkKetuaMod = await import('@/app/api/v1/rk-ketua/route');
    const rkKetuaDetailMod = await import('@/app/api/v1/rk-ketua/[id]/route');
    const pegawaiMod = await import('@/app/api/v1/pegawai/route');

    getProyek = proyekMod.GET;
    getProyekDetail = proyekDetailMod.GET;
    getRKAnggota = rkAnggotaMod.GET;
    getRKAnggotaDetail = rkAnggotaDetailMod.GET;
    getKegiatan = kegiatanMod.GET;
    getKegiatanDetail = kegiatanDetailMod.GET;
    getAktivitas = aktivitasMod.GET;
    getAktivitasDetail = aktivitasDetailMod.GET;
    getRKKetua = rkKetuaMod.GET;
    getRKKetuaDetail = rkKetuaDetailMod.GET;
    getPegawai = pegawaiMod.GET;

    await cleanupTestData(prisma);
    fx = await setupFixture();
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('returns 401 for unauthenticated list requests', async () => {
    const { res } = await getJson(getProyek, '/api/v1/proyek', null);
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid list filters', async () => {
    const adminSession = sessionFor(fx.admin);

    const proyek = await getJson(getProyek, '/api/v1/proyek?status=UNKNOWN', adminSession);
    const rkAnggota = await getJson(
      getRKAnggota,
      `/api/v1/rk-anggota?proyekId=not-a-uuid`,
      adminSession,
    );

    expect(proyek.res.status).toBe(400);
    expect(rkAnggota.res.status).toBe(400);
  });

  it('allows KEPALA to list records from all units', async () => {
    const session = sessionFor(fx.admin);

    expectOnlyIds(idsFrom((await getJson(getProyek, '/api/v1/proyek', session)).json), [
      fx.proyekAId,
      fx.proyekBId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getRKAnggota, '/api/v1/rk-anggota', session)).json), [
      fx.rkAnggotaAId,
      fx.rkAnggotaBId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getKegiatan, '/api/v1/kegiatan', session)).json), [
      fx.kegiatanAId,
      fx.kegiatanBId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getAktivitas, '/api/v1/aktivitas', session)).json), [
      fx.aktivitasAId,
      fx.aktivitasBId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getRKKetua, '/api/v1/rk-ketua', session)).json), [
      fx.rkKetuaAId,
      fx.rkKetuaBId,
    ]);

    const pegawaiIds = idsFrom((await getJson(getPegawai, '/api/v1/pegawai', session)).json);
    expectOnlyIds(pegawaiIds, [fx.admin.id, fx.atasanA.id, fx.pegawaiA.id, fx.pegawaiB.id]);
  });

  it('gives a pegawai outside any tim no unit-wide lists (ATASAN removed)', async () => {
    const session = sessionFor(fx.atasanA);

    expectOnlyIds(idsFrom((await getJson(getProyek, '/api/v1/proyek', session)).json), []);
    expectOnlyIds(idsFrom((await getJson(getRKAnggota, '/api/v1/rk-anggota', session)).json), []);
    expectOnlyIds(idsFrom((await getJson(getKegiatan, '/api/v1/kegiatan', session)).json), []);
    expectOnlyIds(idsFrom((await getJson(getAktivitas, '/api/v1/aktivitas', session)).json), []);
    expectOnlyIds(idsFrom((await getJson(getRKKetua, '/api/v1/rk-ketua', session)).json), []);

    const pegawai = await getJson(getPegawai, '/api/v1/pegawai', session);
    expect(pegawai.res.status).toBe(403);
  });

  it('filters aktivitas lists by assigned pegawai within the caller scope', async () => {
    const adminSession = sessionFor(fx.admin);
    const atasanSession = sessionFor(fx.atasanA);

    expectOnlyIds(
      idsFrom(
        (await getJson(getAktivitas, `/api/v1/aktivitas?pegawaiId=${fx.pegawaiA.id}`, adminSession))
          .json,
      ),
      [fx.aktivitasAId],
    );
    expectOnlyIds(
      idsFrom(
        (await getJson(getAktivitas, `/api/v1/aktivitas?pegawaiId=${fx.pegawaiB.id}`, atasanSession))
          .json,
      ),
      [],
    );
  });

  it('scopes PEGAWAI lists to direct involvement and forbids pegawai directory', async () => {
    const session = sessionFor(fx.pegawaiA);

    expectOnlyIds(idsFrom((await getJson(getProyek, '/api/v1/proyek', session)).json), [
      fx.proyekAId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getRKAnggota, '/api/v1/rk-anggota', session)).json), [
      fx.rkAnggotaAId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getKegiatan, '/api/v1/kegiatan', session)).json), [
      fx.kegiatanAId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getAktivitas, '/api/v1/aktivitas', session)).json), [
      fx.aktivitasAId,
    ]);
    expectOnlyIds(idsFrom((await getJson(getRKKetua, '/api/v1/rk-ketua', session)).json), [
      fx.rkKetuaAId,
    ]);

    const pegawai = await getJson(getPegawai, '/api/v1/pegawai', session);
    expect(pegawai.res.status).toBe(403);
  });

  it('scopes proyek detail access using the same project visibility rules', async () => {
    const adminSession = sessionFor(fx.admin);
    const atasanSession = sessionFor(fx.atasanA);
    const pegawaiSession = sessionFor(fx.pegawaiA);

    const adminOtherUnit = await getDetailJson(
      getProyekDetail,
      `/api/v1/proyek/${fx.proyekBId}`,
      fx.proyekBId,
      adminSession,
    );
    const pegawaiOwn = await getDetailJson(
      getProyekDetail,
      `/api/v1/proyek/${fx.proyekAId}`,
      fx.proyekAId,
      pegawaiSession,
    );
    const pegawaiOtherUnit = await getDetailJson(
      getProyekDetail,
      `/api/v1/proyek/${fx.proyekBId}`,
      fx.proyekBId,
      pegawaiSession,
    );
    const atasanOtherUnit = await getDetailJson(
      getProyekDetail,
      `/api/v1/proyek/${fx.proyekBId}`,
      fx.proyekBId,
      atasanSession,
    );

    expect(adminOtherUnit.res.status).toBe(200);
    expect(pegawaiOwn.res.status).toBe(200);
    expect(pegawaiOtherUnit.res.status).toBe(404);
    expect(atasanOtherUnit.res.status).toBe(404);
  });

  it('scopes rk anggota detail access using the same list visibility rules', async () => {
    const adminSession = sessionFor(fx.admin);
    const atasanSession = sessionFor(fx.atasanA);
    const pegawaiSession = sessionFor(fx.pegawaiA);

    const adminOtherUnit = await getDetailJson(
      getRKAnggotaDetail,
      `/api/v1/rk-anggota/${fx.rkAnggotaBId}`,
      fx.rkAnggotaBId,
      adminSession,
    );
    const atasanOwnUnit = await getDetailJson(
      getRKAnggotaDetail,
      `/api/v1/rk-anggota/${fx.rkAnggotaAId}`,
      fx.rkAnggotaAId,
      atasanSession,
    );
    const pegawaiOwn = await getDetailJson(
      getRKAnggotaDetail,
      `/api/v1/rk-anggota/${fx.rkAnggotaAId}`,
      fx.rkAnggotaAId,
      pegawaiSession,
    );
    const pegawaiOtherUnit = await getDetailJson(
      getRKAnggotaDetail,
      `/api/v1/rk-anggota/${fx.rkAnggotaBId}`,
      fx.rkAnggotaBId,
      pegawaiSession,
    );

    expect(adminOtherUnit.res.status).toBe(200);
    expect(atasanOwnUnit.res.status).toBe(404);
    expect(pegawaiOwn.res.status).toBe(200);
    expect(pegawaiOtherUnit.res.status).toBe(404);
  });

  it('scopes aktivitas detail access using the same list visibility rules', async () => {
    const adminSession = sessionFor(fx.admin);
    const atasanSession = sessionFor(fx.atasanA);
    const pegawaiSession = sessionFor(fx.pegawaiA);

    const adminOtherUnit = await getDetailJson(
      getAktivitasDetail,
      `/api/v1/aktivitas/${fx.aktivitasBId}`,
      fx.aktivitasBId,
      adminSession,
    );
    const atasanOwnUnit = await getDetailJson(
      getAktivitasDetail,
      `/api/v1/aktivitas/${fx.aktivitasAId}`,
      fx.aktivitasAId,
      atasanSession,
    );
    const pegawaiOwn = await getDetailJson(
      getAktivitasDetail,
      `/api/v1/aktivitas/${fx.aktivitasAId}`,
      fx.aktivitasAId,
      pegawaiSession,
    );
    const pegawaiOtherUnit = await getDetailJson(
      getAktivitasDetail,
      `/api/v1/aktivitas/${fx.aktivitasBId}`,
      fx.aktivitasBId,
      pegawaiSession,
    );

    expect(adminOtherUnit.res.status).toBe(200);
    expect(atasanOwnUnit.res.status).toBe(404);
    expect(pegawaiOwn.res.status).toBe(200);
    expect(pegawaiOtherUnit.res.status).toBe(404);
  });

  it('scopes kegiatan detail access using the same list visibility rules', async () => {
    const adminSession = sessionFor(fx.admin);
    const atasanSession = sessionFor(fx.atasanA);
    const pegawaiSession = sessionFor(fx.pegawaiA);

    const adminOtherUnit = await getDetailJson(
      getKegiatanDetail,
      `/api/v1/kegiatan/${fx.kegiatanBId}`,
      fx.kegiatanBId,
      adminSession,
    );
    const atasanOwnUnit = await getDetailJson(
      getKegiatanDetail,
      `/api/v1/kegiatan/${fx.kegiatanAId}`,
      fx.kegiatanAId,
      atasanSession,
    );
    const pegawaiOwn = await getDetailJson(
      getKegiatanDetail,
      `/api/v1/kegiatan/${fx.kegiatanAId}`,
      fx.kegiatanAId,
      pegawaiSession,
    );
    const pegawaiOtherUnit = await getDetailJson(
      getKegiatanDetail,
      `/api/v1/kegiatan/${fx.kegiatanBId}`,
      fx.kegiatanBId,
      pegawaiSession,
    );

    expect(adminOtherUnit.res.status).toBe(200);
    expect(atasanOwnUnit.res.status).toBe(404);
    expect(pegawaiOwn.res.status).toBe(200);
    expect(pegawaiOtherUnit.res.status).toBe(404);
  });

  it('menandai RK Anggota yang dipakai aktivitas aktif sebuah kegiatan', async () => {
    const { GET } = await import('@/app/api/v1/kegiatan/[id]/rk-anggota/route');
    const buatRk = (code: string) =>
      prisma.rKAnggota.create({ data: { proyekId: fx.proyekAId, code, name: `RK ${code}`, status: 'DRAFT' } });
    const [tanpaAktivitas, kegiatanLain, terhapus] = [
      await buatRk('RKA-SCOPE-A-KOSONG'),
      await buatRk('RKA-SCOPE-A-LAIN'),
      await buatRk('RKA-SCOPE-A-HAPUS'),
    ];
    const lain = await prisma.kegiatan.create({
      data: { proyekId: fx.proyekAId, code: 'KEG-SCOPE-A-LAIN', name: 'Kegiatan Scope A lain' },
    });
    const aktivitas = await Promise.all([
      prisma.aktivitas.create({ data: { rkAnggotaId: kegiatanLain.id, kegiatanId: lain.id, code: 'ACT-SCOPE-LAIN', name: 'Di kegiatan lain' } }),
      prisma.aktivitas.create({ data: { rkAnggotaId: terhapus.id, kegiatanId: fx.kegiatanAId, code: 'ACT-SCOPE-HAPUS', name: 'Sudah dihapus', deletedAt: new Date() } }),
    ]);

    try {
      const { res, json } = await getDetailJson(
        GET, `/api/v1/kegiatan/${fx.kegiatanAId}/rk-anggota`, fx.kegiatanAId, sessionFor(fx.admin),
      );
      expect(res.status).toBe(200);
      const jumlah = Object.fromEntries(
        (json as { data: { rkAnggotaId: string; aktivitasCount: number }[] }).data
          .map((row) => [row.rkAnggotaId, row.aktivitasCount]),
      );
      expect(jumlah).toEqual({
        [fx.rkAnggotaAId]: 1, [tanpaAktivitas.id]: 0, [kegiatanLain.id]: 0, [terhapus.id]: 0,
      });
    } finally {
      // Fixture dipakai bersama tes lain di berkas ini.
      await prisma.aktivitas.deleteMany({ where: { id: { in: aktivitas.map((a) => a.id) } } });
      await prisma.kegiatan.delete({ where: { id: lain.id } });
      await prisma.rKAnggota.deleteMany({ where: { id: { in: [tanpaAktivitas.id, kegiatanLain.id, terhapus.id] } } });
    }
  });

  it('scopes rk ketua detail access using the same list visibility rules', async () => {
    const adminSession = sessionFor(fx.admin);
    const atasanSession = sessionFor(fx.atasanA);
    const pegawaiSession = sessionFor(fx.pegawaiA);

    const adminOtherUnit = await getDetailJson(
      getRKKetuaDetail,
      `/api/v1/rk-ketua/${fx.rkKetuaBId}`,
      fx.rkKetuaBId,
      adminSession,
    );
    const atasanOwnUnit = await getDetailJson(
      getRKKetuaDetail,
      `/api/v1/rk-ketua/${fx.rkKetuaAId}`,
      fx.rkKetuaAId,
      atasanSession,
    );
    const pegawaiOwn = await getDetailJson(
      getRKKetuaDetail,
      `/api/v1/rk-ketua/${fx.rkKetuaAId}`,
      fx.rkKetuaAId,
      pegawaiSession,
    );
    const pegawaiOtherUnit = await getDetailJson(
      getRKKetuaDetail,
      `/api/v1/rk-ketua/${fx.rkKetuaBId}`,
      fx.rkKetuaBId,
      pegawaiSession,
    );

    expect(adminOtherUnit.res.status).toBe(200);
    expect(atasanOwnUnit.res.status).toBe(404);
    expect(pegawaiOwn.res.status).toBe(200);
    expect(pegawaiOtherUnit.res.status).toBe(404);
  });

});
