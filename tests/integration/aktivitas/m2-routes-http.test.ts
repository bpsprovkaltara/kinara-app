/**
 * HTTP M2 — route handler aktivitas dengan auth tiruan + PostgreSQL nyata (kinara_test).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PESAN_BELUM_TERTAUT, PESAN_PERLU_TAUTAN_ULANG } from '@/core/services/aktivitas-status-tautan';
import { addTeamMembership, removeTeamMembership } from '@/application/services/team-membership-writer';
import { cleanupTestData } from '../../utils/test-helpers';
import { createM2Base, createM2Pegawai, createM2RkGraph, createM2Siklus, createM2Tim, sessionFor, type M2Pegawai } from './m2-fixture';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
type Handler = (req: NextRequest, ctx?: { params: Promise<{ id: string }> }) => Promise<Response>;

let auth: ReturnType<typeof vi.fn>;
let listGET: Handler;
let listPOST: Handler;
let detailGET: Handler;
let detailPATCH: Handler;
let detailDELETE: Handler;
let submitReviewPOST: Handler;
let statusPATCH: Handler;
let tautkanPOST: Handler;

let owner: M2Pegawai;
let ketua: M2Pegawai;
let ketuaLain: M2Pegawai;
let pegawaiLain: M2Pegawai;
let admin: M2Pegawai;
let rkAnggotaId: string;
let kegiatanId: string;
let archivedId: string;
let timId: string;
let periodeId: string;
let proyekId: string;

async function call(handler: Handler, method: string, path: string, actor: M2Pegawai | null, body?: unknown, id?: string) {
  auth.mockResolvedValue(actor ? sessionFor(actor) : null);
  const req = new NextRequest(`http://localhost${path}`, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
      : {}),
  });
  const res = await handler(req, id ? { params: Promise.resolve({ id }) } : undefined);
  // Stub next/server (tests/mocks) hanya menyediakan json(); 204 tidak dipakai di sini.
  return { status: res.status, json: (await res.json()) as any };
}

beforeAll(async () => {
  const authMod = await import('@/infrastructure/auth/auth');
  auth = vi.mocked(authMod.auth) as unknown as ReturnType<typeof vi.fn>;
  const listMod = await import('@/app/api/v1/aktivitas/route');
  const detailMod = await import('@/app/api/v1/aktivitas/[id]/route');
  const submitMod = await import('@/app/api/v1/aktivitas/[id]/submit-review/route');
  const statusMod = await import('@/app/api/v1/aktivitas/[id]/status/route');
  listGET = listMod.GET as unknown as Handler;
  listPOST = listMod.POST as unknown as Handler;
  detailGET = detailMod.GET as unknown as Handler;
  detailPATCH = detailMod.PATCH as unknown as Handler;
  detailDELETE = detailMod.DELETE as unknown as Handler;
  submitReviewPOST = submitMod.POST as unknown as Handler;
  statusPATCH = statusMod.PATCH as unknown as Handler;
  const tautkanMod = await import('@/app/api/v1/aktivitas/[id]/tautkan/route');
  tautkanPOST = tautkanMod.POST as unknown as Handler;

  await cleanupTestData(prisma);
  const { unitKerja, periode } = await createM2Base(prisma);
  [owner, ketua, ketuaLain, pegawaiLain] = await Promise.all(
    Array.from({ length: 4 }, () => createM2Pegawai(prisma, unitKerja)),
  );
  admin = await createM2Pegawai(prisma, unitKerja, 'KEPALA');
  const tim = await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: owner.id }, { pegawaiId: ketua.id, isKetua: true }]);
  timId = tim.id;
  periodeId = periode.id;
  await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: ketuaLain.id, isKetua: true }]);
  const graph = await createM2RkGraph(prisma, { timId: tim.id, unitKerjaId: unitKerja.id, periodeId: periode.id, anggotaPegawaiId: owner.id });
  rkAnggotaId = graph.rkAnggotaId;
  kegiatanId = graph.kegiatanId;
  proyekId = graph.proyekId;

  const archivedRk = await prisma.rKAnggota.create({
    data: { proyekId: graph.proyekId, code: 'RKA-TEST-M2-HTTP-ARSIP', name: 'RK Test M2 http arsip', status: 'DRAFT', anggota: { create: { pegawaiId: owner.id } } },
  });
  archivedId = (await prisma.aktivitas.create({ data: { rkAnggotaId: archivedRk.id, code: 'AKT-01', name: 'Aktivitas Test M2 http arsip', status: 'IN_PROGRESS' } })).id;
  await prisma.rKAnggota.update({ where: { id: archivedRk.id }, data: { deletedAt: new Date() } });
});

afterAll(async () => {
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

describe('POST /api/v1/aktivitas (M2)', () => {
  it('pegawai mencatat aktivitas tanpa RK → 201 milik sendiri', async () => {
    const { status, json } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, { name: 'Catatan Test M2 http 1' });
    expect(status).toBe(201);
    expect(json.data).toMatchObject({
      rkAnggotaId: null,
      kegiatanId: null,
      pegawaiId: owner.id,
      origin: 'BOTTOM_UP',
      code: 'CTT-0001',
      statusTautan: 'BELUM_TERTAUT',
    });
    expect(json.data.approvalStatus ?? null).toBeNull();
  });

  it('kegiatanId tanpa RK → 400', async () => {
    const { status } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, { name: 'Catatan Test M2 http x', kegiatanId });
    expect(status).toBe(400);
  });

  it('non-admin menyebut pegawai lain → 403', async () => {
    const { status } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, { name: 'Catatan Test M2 http y', pegawaiId: pegawaiLain.id });
    expect(status).toBe(403);
  });

  it('non-admin menyebut pegawai lain pada POST tertaut → 403 (spec §5.1)', async () => {
    const { status } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, {
      name: 'Aktivitas Test M2 http tertaut lain', rkAnggotaId, pegawaiId: pegawaiLain.id,
    });
    expect(status).toBe(403);
  });

  it('non-admin menyebut dirinya sendiri pada POST tertaut → 201', async () => {
    const { status, json } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, {
      name: 'Aktivitas Test M2 http tertaut sendiri', rkAnggotaId, pegawaiId: owner.id,
    });
    expect(status).toBe(201);
    expect(json.data.statusTautan).toBe('TERTAUT');
  });

  it('admin mencatat untuk pegawai aktif lain → 201 milik target', async () => {
    const { status, json } = await call(listPOST, 'POST', '/api/v1/aktivitas', admin, { name: 'Catatan Test M2 http admin', pegawaiId: pegawaiLain.id });
    expect(status).toBe(201);
    expect(json.data.pegawaiId).toBe(pegawaiLain.id);
  });

  it('admin menyebut pegawai tidak ada → 404', async () => {
    const { status } = await call(listPOST, 'POST', '/api/v1/aktivitas', admin, {
      name: 'Catatan Test M2 http 404',
      pegawaiId: '99999999-9999-4999-8999-999999999999',
    });
    expect(status).toBe(404);
  });

  it('jalur tertaut tidak berubah (regresi)', async () => {
    const { status, json } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, { name: 'Aktivitas Test M2 http tertaut', rkAnggotaId, kegiatanId });
    expect(status).toBe(201);
    expect(json.data.rkAnggotaId).toBe(rkAnggotaId);
    expect(json.data.kegiatanId).toBe(kegiatanId);
    expect(json.data.statusTautan).toBe('TERTAUT');
  });
});

describe('GET /api/v1/aktivitas (M2)', () => {
  it('default tidak pernah mengembalikan rkAnggota null (klien lama)', async () => {
    const { status, json } = await call(listGET, 'GET', '/api/v1/aktivitas?limit=100', owner);
    expect(status).toBe(200);
    expect(json.data.length).toBeGreaterThan(0);
    for (const item of json.data) {
      expect(item.rkAnggota).not.toBeNull();
      expect(item.statusTautan).not.toBe('BELUM_TERTAUT');
    }
    expect(json.data.some((i: { id: string }) => i.id === archivedId)).toBe(true);
  });

  it.each([
    ['pemilik', () => owner, true],
    ['ketua tim pemilik', () => ketua, true],
    ['ketua tim lain', () => ketuaLain, false],
    ['pegawai lain', () => pegawaiLain, false],
  ])('statusTautan=BELUM_TERTAUT untuk %s memuat catatan pemilik = %s', async (_label, actor, visible) => {
    const { status, json } = await call(listGET, 'GET', '/api/v1/aktivitas?statusTautan=BELUM_TERTAUT&limit=100', actor());
    expect(status).toBe(200);
    const ownerRows = json.data.filter((i: { pegawaiId: string | null }) => i.pegawaiId === owner.id);
    expect(ownerRows.length > 0).toBe(visible);
    for (const item of json.data) expect(item).toMatchObject({ rkAnggota: null, statusTautan: 'BELUM_TERTAUT' });
  });

  it('filter pegawaiId menyembunyikan catatan anggota dari ketua (tab belum tertaut tanpa filter)', async () => {
    const scoped = await call(
      listGET,
      'GET',
      `/api/v1/aktivitas?statusTautan=BELUM_TERTAUT&pegawaiId=${ketua.id}&limit=100`,
      ketua,
    );
    const unscoped = await call(
      listGET,
      'GET',
      '/api/v1/aktivitas?statusTautan=BELUM_TERTAUT&limit=100',
      ketua,
    );
    expect(scoped.status).toBe(200);
    expect(unscoped.status).toBe(200);
    expect(
      unscoped.json.data.some((i: { pegawaiId: string | null }) => i.pegawaiId === owner.id),
    ).toBe(true);
    expect(
      scoped.json.data.some((i: { pegawaiId: string | null }) => i.pegawaiId === owner.id),
    ).toBe(false);
  });

  it('statusTautan tidak dikenal → 400', async () => {
    const { status } = await call(listGET, 'GET', '/api/v1/aktivitas?statusTautan=SEMUA', owner);
    expect(status).toBe(400);
  });
});

describe('Detail, PATCH, DELETE, workflow (M2)', () => {
  let catatanId: string;

  beforeAll(async () => {
    const { json } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, { name: 'Catatan Test M2 http detail' });
    catatanId = json.data.id;
  });

  it('GET detail: pemilik melihat statusTautan; pegawai lain 404', async () => {
    const mine = await call(detailGET, 'GET', `/api/v1/aktivitas/${catatanId}`, owner, undefined, catatanId);
    expect(mine.status).toBe(200);
    expect(mine.json.data.statusTautan).toBe('BELUM_TERTAUT');
    const other = await call(detailGET, 'GET', `/api/v1/aktivitas/${catatanId}`, pegawaiLain, undefined, catatanId);
    expect(other.status).toBe(404);
  });

  it('GET detail aktivitas pada RK diarsipkan → PERLU_TAUTAN_ULANG', async () => {
    const { status, json } = await call(detailGET, 'GET', `/api/v1/aktivitas/${archivedId}`, owner, undefined, archivedId);
    expect(status).toBe(200);
    expect(json.data.statusTautan).toBe('PERLU_TAUTAN_ULANG');
  });

  it('PATCH mengabaikan rkAnggotaId/pegawaiId dari body (klien lama) dan tetap menyimpan field dasar', async () => {
    const { status, json } = await call(
      detailPATCH, 'PATCH', `/api/v1/aktivitas/${catatanId}`, owner,
      { name: 'Catatan Test M2 http diubah', rkAnggotaId, pegawaiId: pegawaiLain.id }, catatanId,
    );
    expect(status).toBe(200);
    expect(json.data.statusTautan).toBe('BELUM_TERTAUT');
    const row = await prisma.aktivitas.findUniqueOrThrow({ where: { id: catatanId } });
    expect(row).toMatchObject({ name: 'Catatan Test M2 http diubah', rkAnggotaId: null, pegawaiId: owner.id });
  });

  it('PATCH kegiatanId pada aktivitas belum tertaut → 400 dengan pesan tepat', async () => {
    const { status, json } = await call(detailPATCH, 'PATCH', `/api/v1/aktivitas/${catatanId}`, owner, { kegiatanId }, catatanId);
    expect(status).toBe(400);
    expect(json.error).toBe(PESAN_BELUM_TERTAUT);
  });

  it('PATCH oleh ketua tim pemilik → 200; oleh pegawai lain → 403', async () => {
    expect((await call(detailPATCH, 'PATCH', `/api/v1/aktivitas/${catatanId}`, ketua, { description: 'dicek ketua' }, catatanId)).status).toBe(200);
    expect((await call(detailPATCH, 'PATCH', `/api/v1/aktivitas/${catatanId}`, pegawaiLain, { description: 'x' }, catatanId)).status).toBe(403);
  });

  it('submit review ditolak dengan pesan keadaan tautan', async () => {
    const unlinked = await call(submitReviewPOST, 'POST', `/api/v1/aktivitas/${catatanId}/submit-review`, owner, {}, catatanId);
    expect(unlinked.status).toBe(400);
    expect(unlinked.json.error).toBe(PESAN_BELUM_TERTAUT);
    const archived = await call(submitReviewPOST, 'POST', `/api/v1/aktivitas/${archivedId}/submit-review`, owner, {}, archivedId);
    expect(archived.status).toBe(400);
    expect(archived.json.error).toBe(PESAN_PERLU_TAUTAN_ULANG);
  });

  it('quick status: pemilik 200, ketua 403', async () => {
    expect((await call(statusPATCH, 'PATCH', `/api/v1/aktivitas/${catatanId}/status`, owner, { status: 'IN_PROGRESS' }, catatanId)).status).toBe(200);
    expect((await call(statusPATCH, 'PATCH', `/api/v1/aktivitas/${catatanId}/status`, ketua, { status: 'BLOCKED' }, catatanId)).status).toBe(403);
  });

  it('DELETE oleh pemilik melakukan soft delete', async () => {
    const { status } = await call(detailDELETE, 'DELETE', `/api/v1/aktivitas/${catatanId}`, owner, undefined, catatanId);
    expect(status).toBe(200);
    const row = await prisma.aktivitas.findUniqueOrThrow({ where: { id: catatanId } });
    expect(row.deletedAt).not.toBeNull();
  });
});

describe('POST /api/v1/aktivitas/[id]/tautkan', () => {
  async function catat(name: string) {
    const { status, json } = await call(listPOST, 'POST', '/api/v1/aktivitas', owner, { name });
    expect(status).toBe(201);
    return json.data as { id: string; code: string };
  }

  it('pemilik menempel ke RK draf, menyetujui usulan, dan lampiran tetap melekat', async () => {
    const note = await catat('Catatan Test M2 tautkan draf');
    await prisma.aktivitasLampiran.create({
      data: { aktivitasId: note.id, jenis: 'LINK', judul: 'Bukti Test M2', url: 'https://example.com/bukti' },
    });
    const { status, json } = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner,
      { rkAnggotaId }, note.id,
    );
    expect(status).toBe(200);
    expect(json.data).toMatchObject({
      rkAnggotaId,
      pegawaiId: owner.id,
      origin: 'BOTTOM_UP',
      approvalStatus: 'DISETUJUI',
      approvedById: owner.id,
      kegiatanId: null,
      siklusId: null,
    });
    const row = await prisma.aktivitas.findUniqueOrThrow({
      where: { id: note.id },
      include: { lampiran: true },
    });
    expect(row.lampiran).toHaveLength(1);
    expect(row.kegiatanId).toBeNull();
    expect(row.siklusId).toBeNull();
    const again = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner, { rkAnggotaId }, note.id,
    );
    expect(again.status).toBe(409);
    expect(again.json.error).toBe('Catatan ini sudah tertaut');
  });

  it('status FINAL pada RK tidak menghalangi', async () => {
    const graph = await createM2RkGraph(prisma, {
      timId,
      unitKerjaId: owner.unitKerja.id,
      periodeId,
      anggotaPegawaiId: owner.id,
    });
    await prisma.rKAnggota.update({ where: { id: graph.rkAnggotaId }, data: { status: 'FINAL' } });
    const note = await catat('Catatan Test M2 tautkan final');
    const { status, json } = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner,
      { rkAnggotaId: graph.rkAnggotaId }, note.id,
    );
    expect(status).toBe(200);
    expect(json.data.rkAnggotaId).toBe(graph.rkAnggotaId);
  });

  it('usulan yang sudah disetujui tidak ditimpa', async () => {
    const approvedAt = new Date('2026-05-01T00:00:00.000Z');
    const row = await prisma.aktivitas.create({
      data: {
        pegawaiId: owner.id,
        code: `CTT-KEEP-${Date.now()}`,
        name: 'Catatan Test M2 sudah disetujui',
        origin: 'BOTTOM_UP',
        approvalStatus: 'DISETUJUI',
        approvedById: ketua.id,
        approvedAt,
        status: 'IN_PROGRESS',
      },
    });
    const { status } = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${row.id}/tautkan`, owner, { rkAnggotaId }, row.id,
    );
    expect(status).toBe(200);
    const after = await prisma.aktivitas.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.approvedById).toBe(ketua.id);
    expect(after.approvedAt?.toISOString()).toBe(approvedAt.toISOString());
    expect(after.rkAnggotaId).toBe(rkAnggotaId);
  });

  it('admin ditolak tanpa mengubah catatan', async () => {
    const note = await catat('Catatan Test M2 tautkan admin');
    expect((await call(tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, admin, { rkAnggotaId }, note.id)).status).toBe(403);
    const row = await prisma.aktivitas.findUniqueOrThrow({ where: { id: note.id } });
    expect(row.rkAnggotaId).toBeNull();
    expect(row.approvalStatus).toBeNull();
  });

  it('RK diarsipkan, RK orang lain, kode bentrok, dan catatan yang sudah tertaut ditolak', async () => {
    const note = await catat('Catatan Test M2 tautkan tolak');
    const archivedRk = await prisma.rKAnggota.create({
      data: {
        proyekId,
        code: `RKA-TEST-M2-ARSIP-${Date.now()}`,
        name: 'RK Test M2 arsip tautkan',
        status: 'DRAFT',
        deletedAt: new Date(),
        anggota: { create: { pegawaiId: owner.id } },
      },
    });
    const archived = await call(tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner, { rkAnggotaId: archivedRk.id }, note.id);
    expect(archived.status).toBe(409);
    expect(archived.json.error).toBe('RK Anggota sudah diarsipkan');

    const otherGraph = await createM2RkGraph(prisma, {
      timId,
      unitKerjaId: owner.unitKerja.id,
      periodeId,
      anggotaPegawaiId: pegawaiLain.id,
    });
    const other = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner,
      { rkAnggotaId: otherGraph.rkAnggotaId }, note.id,
    );
    expect(other.status).toBe(409);

    await prisma.aktivitas.create({
      data: { rkAnggotaId, code: note.code, name: 'Aktivitas Test M2 bentrok kode', status: 'TODO' },
    });
    const clash = await call(tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner, { rkAnggotaId }, note.id);
    expect(clash.status).toBe(409);
    expect(clash.json.error).toBe('Kode aktivitas sudah dipakai');

    const row = await prisma.aktivitas.findUniqueOrThrow({ where: { id: note.id } });
    expect(row.rkAnggotaId).toBeNull();
  });

  it('pemilik menautkan ulang ke RK proyek lain tanpa menimpa persetujuan', async () => {
    const approvedAt = new Date('2026-04-02T00:00:00.000Z');
    const siklus = await createM2Siklus(prisma, timId, periodeId);
    const archivedRk = await prisma.rKAnggota.create({
      data: {
        proyekId,
        code: `RKA-TEST-M2-ULANG-${Date.now()}`,
        name: 'RK Test M2 ulang arsip',
        status: 'DRAFT',
        deletedAt: new Date(),
        anggota: { create: { pegawaiId: owner.id } },
      },
    });
    const other = await createM2RkGraph(prisma, {
      timId,
      unitKerjaId: owner.unitKerja.id,
      periodeId,
      anggotaPegawaiId: owner.id,
    });
    const perlu = await prisma.aktivitas.create({
      data: {
        rkAnggotaId: archivedRk.id,
        pegawaiId: owner.id,
        kegiatanId,
        siklusId: siklus.id,
        code: `AKT-ULANG-${Date.now()}`,
        name: 'Aktivitas Test M2 tautan ulang',
        status: 'IN_PROGRESS',
        origin: 'BOTTOM_UP',
        approvalStatus: 'DISETUJUI',
        approvedById: ketua.id,
        approvedAt,
      },
    });
    const mainList = await call(listGET, 'GET', '/api/v1/aktivitas?limit=100', owner);
    expect(mainList.json.data.some((item: { id: string }) => item.id === perlu.id)).toBe(true);
    const belumList = await call(listGET, 'GET', '/api/v1/aktivitas?statusTautan=BELUM_TERTAUT&limit=100', owner);
    expect(belumList.json.data.some((item: { id: string }) => item.id === perlu.id)).toBe(false);

    const moved = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${perlu.id}/tautkan`, owner, { rkAnggotaId: other.rkAnggotaId }, perlu.id,
    );
    expect(moved.status).toBe(200);
    const row = await prisma.aktivitas.findUniqueOrThrow({ where: { id: perlu.id } });
    expect(row.rkAnggotaId).toBe(other.rkAnggotaId);
    expect(row.kegiatanId).toBeNull();
    expect(row.siklusId).toBeNull();
    expect(row.approvalStatus).toBe('DISETUJUI');
    expect(row.approvedById).toBe(ketua.id);
    expect(row.approvedAt?.toISOString()).toBe(approvedAt.toISOString());
    expect(row.origin).toBe('BOTTOM_UP');

    const filled = await call(
      detailPATCH, 'PATCH', `/api/v1/aktivitas/${perlu.id}`, owner, { kegiatanId: other.kegiatanId }, perlu.id,
    );
    expect(filled.status).toBe(200);
    expect((await prisma.aktivitas.findUniqueOrThrow({ where: { id: perlu.id } })).kegiatanId).toBe(other.kegiatanId);
  });

  it('ketua tim menautkan ulang catatan anggota tanpa menimpa persetujuan', async () => {
    const approvedAt = new Date('2026-04-03T00:00:00.000Z');
    const archivedRk = await prisma.rKAnggota.create({
      data: {
        proyekId,
        code: `RKA-TEST-M2-ULANG-KETUA-${Date.now()}`,
        name: 'RK Test M2 ulang ketua',
        status: 'DRAFT',
        deletedAt: new Date(),
        anggota: { create: { pegawaiId: owner.id } },
      },
    });
    const perlu = await prisma.aktivitas.create({
      data: {
        rkAnggotaId: archivedRk.id,
        pegawaiId: owner.id,
        code: `AKT-ULANG-KETUA-${Date.now()}`,
        name: 'Aktivitas Test M2 tautan ulang ketua',
        status: 'IN_PROGRESS',
        origin: 'BOTTOM_UP',
        approvalStatus: 'DISETUJUI',
        approvedById: owner.id,
        approvedAt,
      },
    });
    const moved = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${perlu.id}/tautkan`, ketua, { rkAnggotaId }, perlu.id,
    );
    expect(moved.status).toBe(200);
    const row = await prisma.aktivitas.findUniqueOrThrow({ where: { id: perlu.id } });
    expect(row.rkAnggotaId).toBe(rkAnggotaId);
    expect(row.approvedById).toBe(owner.id);
    expect(row.approvedAt?.toISOString()).toBe(approvedAt.toISOString());
  });

  it('ketua tim lain tidak dapat menautkan ulang catatan', async () => {
    const archivedRk = await prisma.rKAnggota.create({
      data: {
        proyekId,
        code: `RKA-TEST-M2-ULANG-LAIN-${Date.now()}`,
        name: 'RK Test M2 ulang ketua lain',
        status: 'DRAFT',
        deletedAt: new Date(),
        anggota: { create: { pegawaiId: owner.id } },
      },
    });
    const perlu = await prisma.aktivitas.create({
      data: {
        rkAnggotaId: archivedRk.id,
        pegawaiId: owner.id,
        code: `AKT-ULANG-LAIN-${Date.now()}`,
        name: 'Aktivitas Test M2 tautan ulang ketua lain',
        status: 'IN_PROGRESS',
        origin: 'BOTTOM_UP',
        approvalStatus: 'DISETUJUI',
        approvedById: owner.id,
        approvedAt: new Date(),
      },
    });
    const moved = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${perlu.id}/tautkan`, ketuaLain, { rkAnggotaId }, perlu.id,
    );
    expect(moved.status).toBe(403);
    expect((await prisma.aktivitas.findUniqueOrThrow({ where: { id: perlu.id } })).rkAnggotaId).toBe(archivedRk.id);
  });

  it('RK yang tidak ada membalas 404 dan body kosong 400', async () => {
    const note = await catat('Catatan Test M2 tautkan hilang');
    const missing = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner,
      { rkAnggotaId: '00000000-0000-4000-8000-000000000000' }, note.id,
    );
    expect(missing.status).toBe(404);
    const invalid = await call(tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner, {}, note.id);
    expect(invalid.status).toBe(400);
  });

  it('setelah tertaut, submit review tidak lagi menolak karena belum tertaut', async () => {
    const note = await catat('Catatan Test M2 tautkan review');
    await prisma.aktivitas.update({ where: { id: note.id }, data: { status: 'IN_PROGRESS' } });
    await prisma.aktivitasLampiran.create({
      data: { aktivitasId: note.id, jenis: 'LINK', judul: 'Bukti Test M2 review', url: 'https://example.com/review' },
    });
    const linked = await call(tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, owner, { rkAnggotaId }, note.id);
    expect(linked.status).toBe(200);
    const review = await call(submitReviewPOST, 'POST', `/api/v1/aktivitas/${note.id}/submit-review`, owner, {}, note.id);
    expect(review.status).toBe(200);
    expect(review.json.data.status).toBe('REVIEW');
  });

  it('ketua menempel catatan anggota yang masih ada di timnya', async () => {
    const note = await catat('Catatan Test M2 tautkan oleh ketua');
    // Penghitung CTT hanya melihat catatan yang belum tertaut, jadi kode bisa
    // bentrok dengan catatan yang baru saja ditempel di tes sebelumnya.
    const code = `CTT-${Date.now()}`;
    await prisma.aktivitas.update({ where: { id: note.id }, data: { code } });
    const { status, json } = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, ketua, { rkAnggotaId }, note.id,
    );
    expect(status).toBe(200);
    expect(json.data).toMatchObject({
      rkAnggotaId,
      pegawaiId: owner.id,
      origin: 'BOTTOM_UP',
      approvalStatus: 'DISETUJUI',
      approvedById: ketua.id,
      kegiatanId: null,
      siklusId: null,
    });
  });

  it('ketua tim lain ditolak tanpa mengubah catatan', async () => {
    const note = await catat('Catatan Test M2 tautkan ketua lain');
    const { status } = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${note.id}/tautkan`, ketuaLain, { rkAnggotaId }, note.id,
    );
    expect(status).toBe(403);
    expect((await prisma.aktivitas.findUniqueOrThrow({ where: { id: note.id } })).rkAnggotaId).toBeNull();
  });

  it('catatan mantan anggota tidak muncul bagi ketua dan tidak bisa ditempel', async () => {
    const leaver = await createM2Pegawai(prisma, owner.unitKerja);
    const membership = await addTeamMembership(prisma, { timId, pegawaiId: leaver.id });
    const created = await call(listPOST, 'POST', '/api/v1/aktivitas', leaver, { name: 'Catatan Test M2 mantan anggota' });
    expect(created.status).toBe(201);
    await removeTeamMembership(prisma, membership.id);

    const ketuaList = await call(listGET, 'GET', '/api/v1/aktivitas?statusTautan=BELUM_TERTAUT&limit=100', ketua);
    expect(ketuaList.json.data.some((item: { id: string }) => item.id === created.json.data.id)).toBe(false);
    const ownList = await call(listGET, 'GET', '/api/v1/aktivitas?statusTautan=BELUM_TERTAUT&limit=100', leaver);
    expect(ownList.json.data.some((item: { id: string }) => item.id === created.json.data.id)).toBe(true);

    const link = await call(
      tautkanPOST, 'POST', `/api/v1/aktivitas/${created.json.data.id}/tautkan`, ketua,
      { rkAnggotaId }, created.json.data.id,
    );
    expect(link.status).toBe(403);
    expect((await prisma.aktivitas.findUniqueOrThrow({ where: { id: created.json.data.id } })).rkAnggotaId).toBeNull();
  });
});
