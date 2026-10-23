/**
 * HTTP M2 — route handler aktivitas dengan auth tiruan + PostgreSQL nyata (kinara_test).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PESAN_BELUM_TERTAUT, PESAN_PERLU_TAUTAN_ULANG } from '@/core/services/aktivitas-status-tautan';
import { cleanupTestData } from '../../utils/test-helpers';
import { createM2Base, createM2Pegawai, createM2RkGraph, createM2Tim, sessionFor, type M2Pegawai } from './m2-fixture';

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

let owner: M2Pegawai;
let ketua: M2Pegawai;
let ketuaLain: M2Pegawai;
let pegawaiLain: M2Pegawai;
let admin: M2Pegawai;
let rkAnggotaId: string;
let kegiatanId: string;
let archivedId: string;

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

  await cleanupTestData(prisma);
  const { unitKerja, periode } = await createM2Base(prisma);
  [owner, ketua, ketuaLain, pegawaiLain] = await Promise.all(
    Array.from({ length: 4 }, () => createM2Pegawai(prisma, unitKerja)),
  );
  admin = await createM2Pegawai(prisma, unitKerja, 'PPK');
  const tim = await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: owner.id }, { pegawaiId: ketua.id, isKetua: true }]);
  await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: ketuaLain.id, isKetua: true }]);
  const graph = await createM2RkGraph(prisma, { timId: tim.id, unitKerjaId: unitKerja.id, periodeId: periode.id, anggotaPegawaiId: owner.id });
  rkAnggotaId = graph.rkAnggotaId;
  kegiatanId = graph.kegiatanId;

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
