/**
 * HTTP Tim — CRUD tim, keanggotaan, dan bahan tim lewat route handler dengan
 * auth di-mock dan PostgreSQL asli.
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { createGate, settledOrBlocked } from '../../utils/pg-lock-wait';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let other: OrgFixture;
let ketuaLain: Actor;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const ids = (json: { data?: Array<{ id: string }> }) => (json.data ?? []).map((t) => t.id);

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const list = await import('@/app/api/v1/tim/route');
  const detail = await import('@/app/api/v1/tim/[id]/route');
  const anggota = await import('@/app/api/v1/tim/[id]/anggota/route');
  const anggotaDetail = await import('@/app/api/v1/tim/[id]/anggota/[anggotaId]/route');
  const bahan = await import('@/app/api/v1/tim/[id]/bahan/route');
  Object.assign(r, {
    list: list.GET, create: list.POST,
    get: detail.GET, patch: detail.PATCH, delete: detail.DELETE,
    listAnggota: anggota.GET, addAnggota: anggota.POST,
    patchAnggota: anggotaDetail.PATCH, removeAnggota: anggotaDetail.DELETE,
    listBahan: bahan.GET, attachBahan: bahan.POST,
  });
  fx = await createOrgFixture(prisma, 'Tim A');
  other = await createOrgFixture(prisma, 'Tim B');
  ketuaLain = other.ketua;
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('GET /api/v1/tim', () => {
  it('menolak tanpa session dan filter tidak valid', async () => {
    as(null);
    expect((await invoke(r.list)).status).toBe(401);
    as(fx.kepala);
    expect((await invoke(r.list, { path: '/api/v1/tim?ketuaPegawaiId=bukan-uuid' })).status).toBe(400);
  });

  it('membatasi daftar: KEPALA semua, ketua dan anggota hanya tim yang diikuti, atasan langsung tanpa tim kosong', async () => {
    as(fx.kepala);
    const all = ids((await invoke(r.list, { path: '/api/v1/tim?search=HTTP&limit=100' })).json);
    expect(all).toEqual(expect.arrayContaining([fx.tim.id, other.tim.id]));

    as(ketuaLain);
    expect(ids((await invoke(r.list, { path: '/api/v1/tim?limit=100' })).json)).toEqual([other.tim.id]);

    // Atasan langsung bukan anggota tim: tidak lagi melihat seluruh tim di unitnya.
    as(fx.atasan);
    expect((await invoke(r.list, { path: '/api/v1/tim?limit=100' })).json.data).toEqual([]);

    as(fx.anggota);
    expect(ids((await invoke(r.list)).json)).toEqual([fx.tim.id]);

    as(fx.outsider);
    const none = await invoke(r.list);
    expect(none.status).toBe(200);
    expect(none.json.data).toEqual([]);
  });
});

describe('POST/PATCH/DELETE /api/v1/tim', () => {
  it('hanya Kepala/Bagian Umum yang membuat tim; IKU dan ketua harus ada', async () => {
    const payload = { name: 'Tim HTTP Baru', ikuIds: [fx.iku.id], ketuaPegawaiId: fx.ketua.id };

    as(null);
    expect((await invoke(r.create, { method: 'POST', body: payload })).status).toBe(401);
    as(fx.atasan);
    expect((await invoke(r.create, { method: 'POST', body: payload })).status).toBe(403);

    as(fx.umum);
    expect((await invoke(r.create, { method: 'POST', body: { ...payload, ikuIds: [] } })).status).toBe(400);
    expect((await invoke(r.create, { method: 'POST', body: { ...payload, ikuIds: [randomUUID()] } })).status).toBe(404);
    expect((await invoke(r.create, { method: 'POST', body: { ...payload, ketuaPegawaiId: randomUUID() } })).status).toBe(404);

    const res = await invoke(r.create, { method: 'POST', body: payload });
    expect(res.status).toBe(201);
    expect(res.json.data.name).toBe('Tim HTTP Baru');
    const ketua = await prisma.anggotaTim.findFirst({ where: { timId: res.json.data.id, isKetua: true } });
    expect(ketua?.pegawaiId).toBe(fx.ketua.id);
  });

  it('detail, update, dan soft delete tim', async () => {
    const tim = await prisma.tim.create({ data: { name: 'Tim HTTP Ubah', unitKerjaId: fx.unit.id } });
    const params = { id: tim.id };

    as(null);
    expect((await invoke(r.get, { params })).status).toBe(401);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: {} })).status).toBe(401);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(401);

    // Pegawai di unit yang sama tetapi bukan anggota tim: di luar scope baca, bukan admin.
    as(fx.atasan);
    expect((await invoke(r.get, { params })).status).toBe(404);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: { name: 'X' } })).status).toBe(403);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(403);

    as(fx.umum);
    expect((await invoke(r.get, { params: { id: randomUUID() } })).status).toBe(404);
    const detail = await invoke(r.get, { params });
    expect(detail.status).toBe(200);
    expect(detail.json.data.id).toBe(tim.id);

    as(fx.kepala);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: { name: '' } })).status).toBe(400);
    const updated = await invoke(r.patch, { method: 'PATCH', params, body: { name: 'Tim HTTP Diubah', isActive: false } });
    expect(updated.status).toBe(200);
    expect(updated.json.data).toMatchObject({ name: 'Tim HTTP Diubah', isActive: false });

    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(200);
    expect((await prisma.tim.findUnique({ where: { id: tim.id } }))?.deletedAt).toBeInstanceOf(Date);
    expect((await invoke(r.get, { params })).status).toBe(404);
  });
});

describe('Anggota tim', () => {
  it('daftar anggota memuat data pegawai; tambah/ubah/hapus hanya Kepala/Bagian Umum', async () => {
    const timParams = { id: fx.tim.id };

    as(null);
    expect((await invoke(r.listAnggota, { params: timParams })).status).toBe(401);
    expect((await invoke(r.addAnggota, { method: 'POST', params: timParams, body: {} })).status).toBe(401);

    as(fx.anggota);
    const list = await invoke(r.listAnggota, { params: timParams });
    expect(list.status).toBe(200);
    expect(list.json.total).toBe(2);
    expect(list.json.data.map((a: { pegawaiId: string }) => a.pegawaiId).sort()).toEqual([fx.ketua.id, fx.anggota.id].sort());

    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    expect((await invoke(r.addAnggota, { method: 'POST', params: timParams, body: { pegawaiId: baru.id } })).status).toBe(403);

    as(fx.kepala);
    expect((await invoke(r.addAnggota, { method: 'POST', params: timParams, body: { pegawaiId: 'x' } })).status).toBe(400);
    const added = await invoke(r.addAnggota, { method: 'POST', params: timParams, body: { pegawaiId: baru.id } });
    expect(added.status).toBe(201);
    expect(added.json.data).toMatchObject({ pegawaiId: baru.id, isKetua: false });
    const anggotaParams = { id: fx.tim.id, anggotaId: added.json.data.id };

    as(fx.anggota);
    expect((await invoke(r.patchAnggota, { method: 'PATCH', params: anggotaParams, body: { isKetua: true } })).status).toBe(403);
    expect((await invoke(r.removeAnggota, { method: 'DELETE', params: anggotaParams })).status).toBe(403);

    as(fx.umum);
    expect((await invoke(r.patchAnggota, { method: 'PATCH', params: anggotaParams, body: {} })).status).toBe(400);
    const promoted = await invoke(r.patchAnggota, { method: 'PATCH', params: anggotaParams, body: { isKetua: true } });
    expect(promoted.status).toBe(200);
    expect(promoted.json.data.isKetua).toBe(true);

    expect((await invoke(r.removeAnggota, { method: 'DELETE', params: anggotaParams })).status).toBe(200);
    const after = await invoke(r.listAnggota, { params: timParams });
    expect(after.json.data.map((a: { pegawaiId: string }) => a.pegawaiId)).not.toContain(baru.id);

    as(null);
    expect((await invoke(r.patchAnggota, { method: 'PATCH', params: anggotaParams, body: { isKetua: false } })).status).toBe(401);
    expect((await invoke(r.removeAnggota, { method: 'DELETE', params: anggotaParams })).status).toBe(401);
  });
});

describe('Bahan tim', () => {
  it('anggota tim dan admin dapat melampirkan bahan; pegawai luar tim ditolak', async () => {
    const bahan = await prisma.bahan.create({
      data: { unitKerjaId: fx.unit.id, judul: 'Bahan HTTP Tim', url: 'https://example.com/a', createdById: fx.ketua.id },
    });
    const params = { id: fx.tim.id };

    as(null);
    expect((await invoke(r.listBahan, { params })).status).toBe(401);
    expect((await invoke(r.attachBahan, { method: 'POST', params, body: { bahanId: bahan.id } })).status).toBe(401);

    as(fx.outsider);
    expect((await invoke(r.attachBahan, { method: 'POST', params, body: { bahanId: bahan.id } })).status).toBe(403);

    as(fx.anggota);
    expect((await invoke(r.attachBahan, { method: 'POST', params, body: { bahanId: 'x' } })).status).toBe(400);
    const attached = await invoke(r.attachBahan, { method: 'POST', params, body: { bahanId: bahan.id, catatan: 'Rujukan' } });
    expect(attached.status).toBe(201);

    const list = await invoke(r.listBahan, { params });
    expect(list.status).toBe(200);
    expect(list.json.total).toBe(1);
    expect(JSON.stringify(list.json.data)).toContain('Bahan HTTP Tim');

    as(fx.kepala);
    const otherTim = await invoke(r.attachBahan, { method: 'POST', params: { id: other.tim.id }, body: { bahanId: bahan.id } });
    expect(otherTim.status).toBe(201);
  });
});

describe('POST /api/v1/tim/[id]/anggota pada tim yang sudah dihapus (issue #58)', () => {
  it('menolak 404 tanpa membuat keanggotaan maupun entri changes Sync API', async () => {
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const tim = await prisma.tim.create({ data: { name: 'Tim HTTP Akan Dihapus', isActive: true } });
    const params = { id: tim.id };
    as(fx.kepala);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(200);

    const res = await invoke(r.addAnggota, { method: 'POST', params, body: { pegawaiId: baru.id } });

    expect(res.status).toBe(404);
    expect(await prisma.anggotaTim.count({ where: { timId: tim.id } })).toBe(0);
    expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(0);
  });

  it('menolak 404 untuk tim yang tidak ada (bukan 500 akibat pelanggaran FK)', async () => {
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    as(fx.kepala);

    const res = await invoke(r.addAnggota, { method: 'POST', params: { id: randomUUID() }, body: { pegawaiId: baru.id } });

    expect(res.status).toBe(404);
  });

  it('balapan: hapus tim belum commit saat POST sudah lolos pra-cek → 404 (bukan 500 APPLICATION_ERROR), tanpa keanggotaan maupun entri changes', async () => {
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');
    const tim = await prisma.tim.create({ data: { name: 'Tim HTTP Balapan Hapus', isActive: true } });
    const prismaDelete = new PrismaClient();
    try {
      const deleteWrote = createGate();
      const releaseDelete = createGate();
      const deleteTx = prismaDelete.$transaction(async (tx) => {
        await tx.tim.update({ where: { id: tim.id }, data: { deletedAt: new Date() } });
        deleteWrote.open();
        await releaseDelete.opened;
      }, { timeout: 20_000, maxWait: 20_000 });
      await deleteWrote.opened;

      // Pra-cek route membaca tim aktif (hapus belum commit), lalu repository menunggu lock tim.
      as(fx.kepala);
      const post = invoke(r.addAnggota, { method: 'POST', params: { id: tim.id }, body: { pegawaiId: baru.id } });
      expect(await settledOrBlocked(prisma, post)).toBe('blocked');
      releaseDelete.open();
      await deleteTx;
      const res = await post;

      expect(res.status).toBe(404);
      expect(await prisma.anggotaTim.count({ where: { timId: tim.id } })).toBe(0);
      expect(await prisma.syncTimMembershipChange.count({ where: { timId: tim.id } })).toBe(0);
    } finally {
      await prismaDelete.$disconnect();
    }
  }, 30_000);
});
