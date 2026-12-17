/**
 * HTTP data referensi — jabatan, wilayah, unit kerja, dan periode kinerja.
 * `next/cache` di-mock karena daftar unit kerja/periode memakai `'use cache'`
 * dan mutasi referensi memanggil `revalidateTag` (butuh runtime Next).
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, invoke, sessionFor, uniq, type Actor, type RouteHandler } from '../../utils/route-harness';
import { createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn(), revalidateTag: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
let revalidateTag: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let admin: Actor;
let pegawai: Actor;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
  revalidateTag = mocked((await import('next/cache')).revalidateTag);
  const jabatan = await import('@/app/api/v1/jabatan/route');
  const jabatanId = await import('@/app/api/v1/jabatan/[id]/route');
  const wilayah = await import('@/app/api/v1/wilayah/route');
  const wilayahId = await import('@/app/api/v1/wilayah/[id]/route');
  const unitKerja = await import('@/app/api/v1/unit-kerja/route');
  Object.assign(r, {
    listJabatan: jabatan.GET, createJabatan: jabatan.POST,
    getJabatan: jabatanId.GET, patchJabatan: jabatanId.PATCH, deleteJabatan: jabatanId.DELETE,
    listWilayah: wilayah.GET, createWilayah: wilayah.POST,
    getWilayah: wilayahId.GET, patchWilayah: wilayahId.PATCH, deleteWilayah: wilayahId.DELETE,
    listUnit: unitKerja.GET, createUnit: unitKerja.POST,
    listPeriode: (await import('@/app/api/v1/periode/route')).GET,
  });
  const unit = await createTestUnitKerja(prisma, { name: 'Unit HTTP Referensi' });
  const unitRef = { id: unit.id, code: unit.code, name: unit.name };
  admin = await createActor(prisma, unitRef, 'ADMIN_HR');
  pegawai = await createActor(prisma, unitRef, 'PEGAWAI');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('Jabatan', () => {
  it('CRUD oleh ADMIN_HR; pegawai hanya membaca; validasi dan 404', async () => {
    as(null);
    expect((await invoke(r.listJabatan)).status).toBe(401);
    expect((await invoke(r.createJabatan, { method: 'POST', body: {} })).status).toBe(401);
    expect((await invoke(r.getJabatan, { params: { id: randomUUID() } })).status).toBe(401);
    expect((await invoke(r.patchJabatan, { method: 'PATCH', params: { id: randomUUID() }, body: {} })).status).toBe(401);
    expect((await invoke(r.deleteJabatan, { method: 'DELETE', params: { id: randomUUID() } })).status).toBe(401);

    const body = { nama: `Statistisi HTTP ${uniq()}`, jenisJabatan: 'FUNGSIONAL', kategori: 'FUNGSIONAL_AHLI', jenjang: 'Ahli Pertama' };
    as(pegawai);
    expect((await invoke(r.createJabatan, { method: 'POST', body })).status).toBe(403);

    as(admin);
    expect((await invoke(r.createJabatan, { method: 'POST', body: { ...body, jenisJabatan: 'LAINNYA' } })).status).toBe(400);
    const created = await invoke(r.createJabatan, { method: 'POST', body });
    expect(created.status).toBe(201);
    const id = created.json.data.id;

    as(pegawai);
    const list = await invoke(r.listJabatan, { path: `/api/v1/jabatan?search=${encodeURIComponent(body.nama)}&jenisJabatan=FUNGSIONAL&isActive=true` });
    expect(list.status).toBe(200);
    expect(list.json.data.map((j: { id: string }) => j.id)).toEqual([id]);
    expect((await invoke(r.listJabatan, { path: '/api/v1/jabatan?limit=0' })).status).toBe(400);
    expect((await invoke(r.getJabatan, { params: { id } })).json.data.nama).toBe(body.nama);
    expect((await invoke(r.getJabatan, { params: { id: randomUUID() } })).status).toBe(404);
    expect((await invoke(r.patchJabatan, { method: 'PATCH', params: { id }, body: { nama: 'X' } })).status).toBe(403);
    expect((await invoke(r.deleteJabatan, { method: 'DELETE', params: { id } })).status).toBe(403);

    as(admin);
    expect((await invoke(r.patchJabatan, { method: 'PATCH', params: { id }, body: { kelasJabatan: 'tujuh' } })).status).toBe(400);
    const patched = await invoke(r.patchJabatan, { method: 'PATCH', params: { id }, body: { jenjang: 'Ahli Muda', kelasJabatan: 9 } });
    expect(patched.status).toBe(200);
    expect(patched.json.data).toMatchObject({ jenjang: 'Ahli Muda', kelasJabatan: 9 });
    expect((await invoke(r.deleteJabatan, { method: 'DELETE', params: { id } })).status).toBe(204);
    expect((await invoke(r.getJabatan, { params: { id } })).status).toBe(404);
  });
});

describe('Wilayah', () => {
  it('CRUD hierarki provinsi → kabupaten oleh ADMIN_HR', async () => {
    as(null);
    expect((await invoke(r.listWilayah)).status).toBe(401);
    expect((await invoke(r.createWilayah, { method: 'POST', body: {} })).status).toBe(401);
    expect((await invoke(r.getWilayah, { params: { id: randomUUID() } })).status).toBe(401);
    expect((await invoke(r.patchWilayah, { method: 'PATCH', params: { id: randomUUID() }, body: {} })).status).toBe(401);
    expect((await invoke(r.deleteWilayah, { method: 'DELETE', params: { id: randomUUID() } })).status).toBe(401);

    as(pegawai);
    expect((await invoke(r.createWilayah, { method: 'POST', body: { nama: 'X', jenis: 'PROVINSI' } })).status).toBe(403);

    as(admin);
    expect((await invoke(r.createWilayah, { method: 'POST', body: { nama: 'X', jenis: 'DESA' } })).status).toBe(400);
    const kode = uniq();
    const prov = await invoke(r.createWilayah, { method: 'POST', body: { nama: `Provinsi HTTP ${kode}`, jenis: 'PROVINSI', kodeBps: `P${kode}`.slice(0, 20) } });
    expect(prov.status).toBe(201);
    const kab = await invoke(r.createWilayah, {
      method: 'POST',
      body: { nama: `Kabupaten HTTP ${kode}`, jenis: 'KABUPATEN', parentId: prov.json.data.id },
    });
    expect(kab.status).toBe(201);
    expect(kab.json.data.parentId).toBe(prov.json.data.id);

    as(pegawai);
    const children = await invoke(r.listWilayah, { path: `/api/v1/wilayah?parentId=${prov.json.data.id}&jenis=KABUPATEN` });
    expect(children.json.data.map((w: { id: string }) => w.id)).toEqual([kab.json.data.id]);
    expect((await invoke(r.listWilayah, { path: '/api/v1/wilayah?jenis=DESA' })).status).toBe(400);
    expect((await invoke(r.getWilayah, { params: { id: kab.json.data.id } })).json.data.nama).toBe(`Kabupaten HTTP ${kode}`);
    expect((await invoke(r.getWilayah, { params: { id: randomUUID() } })).status).toBe(404);
    expect((await invoke(r.patchWilayah, { method: 'PATCH', params: { id: kab.json.data.id }, body: { nama: 'X' } })).status).toBe(403);
    expect((await invoke(r.deleteWilayah, { method: 'DELETE', params: { id: kab.json.data.id } })).status).toBe(403);

    as(admin);
    expect((await invoke(r.patchWilayah, { method: 'PATCH', params: { id: kab.json.data.id }, body: { jenis: 'DESA' } })).status).toBe(400);
    const patched = await invoke(r.patchWilayah, { method: 'PATCH', params: { id: kab.json.data.id }, body: { nama: `Kota HTTP ${kode}`, jenis: 'KOTA' } });
    expect(patched.json.data).toMatchObject({ nama: `Kota HTTP ${kode}`, jenis: 'KOTA' });
    expect((await invoke(r.deleteWilayah, { method: 'DELETE', params: { id: kab.json.data.id } })).status).toBe(204);
    expect((await invoke(r.getWilayah, { params: { id: kab.json.data.id } })).status).toBe(404);
  });
});

describe('Unit kerja', () => {
  it('daftar dengan pencarian; create memvalidasi kode dan menginvalidasi tag referensi', async () => {
    as(null);
    expect((await invoke(r.listUnit)).status).toBe(401);
    expect((await invoke(r.createUnit, { method: 'POST', body: {} })).status).toBe(401);

    as(admin);
    expect((await invoke(r.listUnit, { path: '/api/v1/unit-kerja?limit=500' })).status).toBe(400);
    expect((await invoke(r.createUnit, { method: 'POST', body: { name: 'Unit HTTP Baru', code: 'kode spasi' } })).status).toBe(400);

    revalidateTag.mockClear();
    const code = `UK-TEST-${uniq()}`;
    const created = await invoke(r.createUnit, { method: 'POST', body: { name: 'Unit HTTP Baru', code, email: 'unit@example.com' } });
    expect(created.status).toBe(201);
    expect(created.json.data).toMatchObject({ name: 'Unit HTTP Baru', code });
    expect(revalidateTag).toHaveBeenCalled();

    const list = await invoke(r.listUnit, { path: '/api/v1/unit-kerja?search=Unit HTTP Baru' });
    expect(list.status).toBe(200);
    expect(list.json.data.map((u: { code: string }) => u.code)).toContain(code);
    expect(list.json.total).toBeGreaterThanOrEqual(1);
  });
});

describe('Periode kinerja', () => {
  it('daftar periode dengan filter isActive dan paginasi', async () => {
    const make = (year: number, isActive: boolean) =>
      prisma.periodeKinerja.create({
        data: {
          name: `Periode HTTP ${year}`, year, jenis: 'TAHUNAN', status: isActive ? 'AKTIF' : 'DRAFT', isActive,
          startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-12-31`),
        },
      });
    const aktif = await make(2081, true);
    const draft = await make(2082, false);

    as(null);
    expect((await invoke(r.listPeriode)).status).toBe(401);

    as(pegawai);
    expect((await invoke(r.listPeriode, { path: '/api/v1/periode?isActive=ya' })).status).toBe(400);
    const active = await invoke(r.listPeriode, { path: '/api/v1/periode?isActive=true&limit=100' });
    expect(active.status).toBe(200);
    const activeIds = active.json.data.map((p: { id: string }) => p.id);
    expect(activeIds).toContain(aktif.id);
    expect(activeIds).not.toContain(draft.id);
    const all = await invoke(r.listPeriode, { path: '/api/v1/periode?limit=1&page=1' });
    expect(all.json.data).toHaveLength(1);
    expect(all.json.total).toBeGreaterThanOrEqual(2);
  });
});
