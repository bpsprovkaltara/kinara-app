/**
 * HTTP RK Ketua dan RK Anggota: detail ber-scope, alur status (ajukan →
 * setujui/revisi) beserta notifikasi, keanggotaan RK Anggota, dan hapus.
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let other: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const notifCount = (actor: Actor) => prisma.notification.count({ where: { userId: actor.userId } });

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
  const rkk = await import('@/app/api/v1/rk-ketua/[id]/route');
  const rka = await import('@/app/api/v1/rk-anggota/[id]/route');
  const anggota = await import('@/app/api/v1/rk-anggota/[id]/anggota/route');
  Object.assign(r, {
    getRKK: rkk.GET, patchRKK: rkk.PATCH, deleteRKK: rkk.DELETE,
    getRKA: rka.GET, patchRKA: rka.PATCH, deleteRKA: rka.DELETE,
    listAnggota: anggota.GET, addAnggota: anggota.POST,
    removeAnggota: (await import('@/app/api/v1/rk-anggota/[id]/anggota/[pegawaiId]/route')).DELETE,
  });
  fx = await createOrgFixture(prisma, 'RK A');
  other = await createOrgFixture(prisma, 'RK B');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('RK Ketua /api/v1/rk-ketua/[id]', () => {
  it('detail mengikuti scope: anggota tim boleh, pegawai luar mendapat 404', async () => {
    const params = { id: fx.rkKetua.id };
    as(null);
    expect((await invoke(r.getRKK, { params })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.getRKK, { params })).json.data.id).toBe(fx.rkKetua.id);
    as(other.anggota);
    expect((await invoke(r.getRKK, { params })).status).toBe(404);
    as(fx.ppk);
    expect((await invoke(r.getRKK, { params })).status).toBe(200);
  });

  it('ketua mengubah → otomatis DIAJUKAN dan PPK diberi tahu; hanya PPK yang menyetujui', async () => {
    const params = { id: fx.rkKetua.id };

    as(null);
    expect((await invoke(r.patchRKK, { method: 'PATCH', params, body: {} })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.patchRKK, { method: 'PATCH', params, body: { name: 'X' } })).status).toBe(403);

    as(fx.ketua);
    expect((await invoke(r.patchRKK, { method: 'PATCH', params, body: { code: 'SALAH' } })).status).toBe(400);
    expect((await invoke(r.patchRKK, { method: 'PATCH', params: { id: randomUUID() }, body: { name: 'X' } })).status).toBe(404);
    expect((await invoke(r.patchRKK, { method: 'PATCH', params, body: { status: 'DISETUJUI' } })).status).toBe(403);

    const ppkBefore = await notifCount(fx.ppk);
    const submitted = await invoke(r.patchRKK, { method: 'PATCH', params, body: { name: 'RK Ketua HTTP Diubah', status: 'DRAFT' } });
    expect(submitted.status).toBe(200);
    expect(submitted.json.data).toMatchObject({ name: 'RK Ketua HTTP Diubah', status: 'DIAJUKAN' });
    expect(await notifCount(fx.ppk)).toBeGreaterThan(ppkBefore);

    const ketuaBefore = await notifCount(fx.ketua);
    as(fx.ppk);
    const approved = await invoke(r.patchRKK, { method: 'PATCH', params, body: { status: 'DISETUJUI' } });
    expect(approved.status).toBe(200);
    expect(approved.json.data.status).toBe('DISETUJUI');
    expect(await notifCount(fx.ketua)).toBeGreaterThan(ketuaBefore);

    as(fx.adminHr);
    expect((await invoke(r.patchRKK, { method: 'PATCH', params, body: { status: 'REVISI' } })).status).toBe(403);
  });

  it('hapus hanya oleh admin atau ketua tim', async () => {
    const rkk = await prisma.rKKetua.create({ data: { ikuId: fx.iku.id, timId: fx.tim.id, code: `RKK-HTTP-DEL-${Date.now()}`, name: 'RK Ketua HTTP Hapus', status: 'DRAFT' } });
    const params = { id: rkk.id };
    as(null);
    expect((await invoke(r.deleteRKK, { method: 'DELETE', params })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.deleteRKK, { method: 'DELETE', params })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.deleteRKK, { method: 'DELETE', params: { id: randomUUID() } })).status).toBe(404);
    expect((await invoke(r.deleteRKK, { method: 'DELETE', params })).status).toBe(204);
    expect((await prisma.rKKetua.findUnique({ where: { id: rkk.id } }))?.deletedAt).toBeInstanceOf(Date);
  });
});

describe('RK Anggota /api/v1/rk-anggota/[id]', () => {
  it('detail ber-scope dan 404 untuk pegawai di luar keterlibatan', async () => {
    const params = { id: fx.rkAnggota.id };
    as(null);
    expect((await invoke(r.getRKA, { params })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.getRKA, { params })).json.data.id).toBe(fx.rkAnggota.id);
    as(other.anggota);
    expect((await invoke(r.getRKA, { params })).status).toBe(404);
  });

  it('pemilik mengubah → DIAJUKAN dengan notifikasi; hanya ketua yang menyetujui', async () => {
    const params = { id: fx.rkAnggota.id };

    as(null);
    expect((await invoke(r.patchRKA, { method: 'PATCH', params, body: {} })).status).toBe(401);
    as(fx.outsider);
    expect((await invoke(r.patchRKA, { method: 'PATCH', params, body: { name: 'X' } })).status).toBe(403);

    as(fx.anggota);
    expect((await invoke(r.patchRKA, { method: 'PATCH', params, body: { code: 'SALAH' } })).status).toBe(400);
    expect((await invoke(r.patchRKA, { method: 'PATCH', params, body: { status: 'DISETUJUI' } })).status).toBe(403);
    const ketuaBefore = await notifCount(fx.ketua);
    const submitted = await invoke(r.patchRKA, { method: 'PATCH', params, body: { name: 'RK Anggota HTTP Diubah' } });
    expect(submitted.status).toBe(200);
    expect(submitted.json.data).toMatchObject({ name: 'RK Anggota HTTP Diubah', status: 'DIAJUKAN' });
    expect(await notifCount(fx.ketua)).toBeGreaterThan(ketuaBefore);

    const anggotaBefore = await notifCount(fx.anggota);
    as(fx.ketua);
    const approved = await invoke(r.patchRKA, { method: 'PATCH', params, body: { status: 'DISETUJUI' } });
    expect(approved.json.data.status).toBe('DISETUJUI');
    const revisi = await invoke(r.patchRKA, { method: 'PATCH', params, body: { status: 'REVISI' } });
    expect(revisi.json.data.status).toBe('REVISI');
    expect(await notifCount(fx.anggota)).toBeGreaterThan(anggotaBefore);
  });

  it('keanggotaan: ketua menambah/menghapus anggota; anggota hanya membaca', async () => {
    const params = { id: fx.rkAnggota.id };
    const baru = await createActor(prisma, fx.unitKerja, 'PEGAWAI');

    as(null);
    expect((await invoke(r.listAnggota, { params })).status).toBe(401);
    expect((await invoke(r.addAnggota, { method: 'POST', params, body: {} })).status).toBe(401);
    expect((await invoke(r.removeAnggota, { method: 'DELETE', params: { id: fx.rkAnggota.id, pegawaiId: baru.id } })).status).toBe(401);

    as(fx.outsider);
    expect((await invoke(r.listAnggota, { params })).status).toBe(403);

    as(fx.anggota);
    expect((await invoke(r.listAnggota, { params })).json.data.map((a: { pegawaiId: string }) => a.pegawaiId)).toEqual([fx.anggota.id]);
    expect((await invoke(r.addAnggota, { method: 'POST', params, body: { pegawaiIds: [baru.id] } })).status).toBe(403);

    as(fx.ketua);
    expect((await invoke(r.addAnggota, { method: 'POST', params, body: { pegawaiIds: [] } })).status).toBe(400);
    const added = await invoke(r.addAnggota, { method: 'POST', params, body: { pegawaiIds: [baru.id] } });
    expect(added.status).toBe(201);
    expect(added.json.data.map((a: { pegawaiId: string }) => a.pegawaiId)).toContain(baru.id);

    as(fx.anggota);
    expect((await invoke(r.removeAnggota, { method: 'DELETE', params: { id: fx.rkAnggota.id, pegawaiId: baru.id } })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.removeAnggota, { method: 'DELETE', params: { id: fx.rkAnggota.id, pegawaiId: baru.id } })).status).toBe(200);
    const after = await invoke(r.listAnggota, { params });
    expect(after.json.data.map((a: { pegawaiId: string }) => a.pegawaiId)).not.toContain(baru.id);
  });

  it('hapus RK Anggota oleh pihak yang berwenang', async () => {
    const rka = await prisma.rKAnggota.create({
      data: { proyekId: fx.proyek.id, code: `RKA-HTTP-DEL-${Date.now()}`, name: 'RK Anggota HTTP Hapus', status: 'DRAFT', anggota: { create: { pegawaiId: fx.anggota.id } } },
    });
    const params = { id: rka.id };
    as(null);
    expect((await invoke(r.deleteRKA, { method: 'DELETE', params })).status).toBe(401);
    as(fx.outsider);
    expect((await invoke(r.deleteRKA, { method: 'DELETE', params })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.deleteRKA, { method: 'DELETE', params })).status).toBe(204);
    expect((await prisma.rKAnggota.findUnique({ where: { id: rka.id } }))?.deletedAt).toBeInstanceOf(Date);
  });
});
