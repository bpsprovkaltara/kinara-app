/**
 * HTTP Penugasan Target antar-tim: Ketua Tim sumber (induk) menugaskan target
 * ke Tim turunan; Ketua Tim target menerima atau mengajukan revisi; Ketua Tim
 * sumber menyetujui/menolak revisi.
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let sumber: OrgFixture;
let target: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const post = (route: RouteHandler, id: string, body?: unknown) => invoke(route, { method: 'POST', params: { id }, body });

async function assign(judul: string) {
  as(sumber.ketua);
  const res = await invoke(r.create, {
    method: 'POST',
    body: { sumberTimId: sumber.tim.id, targetTimId: target.tim.id, ikuId: sumber.iku.id, judul, targetNilai: 10, satuan: 'DOKUMEN', dueDate: '2026-12-31T00:00:00.000Z' },
  });
  expect(res.status).toBe(201);
  return res.json.data.id as string;
}

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
  const list = await import('@/app/api/v1/penugasan-target/route');
  Object.assign(r, {
    list: list.GET, create: list.POST,
    terima: (await import('@/app/api/v1/penugasan-target/[id]/terima/route')).POST,
    revisi: (await import('@/app/api/v1/penugasan-target/[id]/revisi/route')).POST,
    approve: (await import('@/app/api/v1/penugasan-target/[id]/revisi/approve/route')).POST,
    reject: (await import('@/app/api/v1/penugasan-target/[id]/revisi/reject/route')).POST,
  });
  sumber = await createOrgFixture(prisma, 'Sumber');
  target = await createOrgFixture(prisma, 'Target');
  await prisma.tim.update({ where: { id: target.tim.id }, data: { indukTimId: sumber.tim.id } });
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('POST /api/v1/penugasan-target', () => {
  it('hanya Ketua Tim sumber ke Tim turunannya', async () => {
    const body = { sumberTimId: sumber.tim.id, targetTimId: target.tim.id, judul: 'Target HTTP' };

    as(null);
    expect((await invoke(r.create, { method: 'POST', body })).status).toBe(401);

    as(sumber.ketua);
    expect((await invoke(r.create, { method: 'POST', body: { ...body, judul: '' } })).status).toBe(400);
    expect((await invoke(r.create, { method: 'POST', body: { ...body, targetNilai: -1 } })).status).toBe(400);
    expect((await invoke(r.create, { method: 'POST', body: { ...body, targetTimId: randomUUID() } })).status).toBe(400);
    // arah terbalik: tim sumber bukan turunan tim target
    expect((await invoke(r.create, { method: 'POST', body: { ...body, sumberTimId: sumber.tim.id, targetTimId: sumber.tim.id } })).status).toBe(403);

    as(sumber.anggota);
    expect((await invoke(r.create, { method: 'POST', body })).status).toBe(403);

    as(target.ketua);
    expect((await invoke(r.create, { method: 'POST', body: { ...body, sumberTimId: target.tim.id, targetTimId: sumber.tim.id } })).status).toBe(403);
  });
});

describe('GET /api/v1/penugasan-target', () => {
  it('daftar terbatas pada tim yang diikuti aktor', async () => {
    const id = await assign('Target HTTP Daftar');

    as(null);
    expect((await invoke(r.list)).status).toBe(401);

    as(target.anggota);
    expect((await invoke(r.list, { path: '/api/v1/penugasan-target?status=SALAH' })).status).toBe(400);
    const mine = await invoke(r.list, { path: `/api/v1/penugasan-target?targetTimId=${target.tim.id}&status=DITUGASKAN` });
    expect(mine.status).toBe(200);
    expect(mine.json.data.map((p: { id: string }) => p.id)).toContain(id);

    as(sumber.outsider);
    const none = await invoke(r.list);
    expect(none.json.data).toEqual([]);
    expect(none.json.total).toBe(0);
  });
});

describe('Alur terima dan revisi', () => {
  it('terima oleh Ketua Tim target', async () => {
    const id = await assign('Target HTTP Terima');

    as(null);
    expect((await post(r.terima, id)).status).toBe(401);
    as(sumber.ketua);
    expect((await post(r.terima, id)).status).toBe(403);
    as(target.ketua);
    expect((await post(r.terima, 'x')).status).toBe(400);
    expect((await post(r.terima, randomUUID())).status).toBe(404);
    const res = await post(r.terima, id);
    expect(res.status).toBe(200);
    expect(res.json.data.status).toBe('DITERIMA');
  });

  it('revisi → setujui mengganti target; revisi → tolak mempertahankan target', async () => {
    const setuju = await assign('Target HTTP Setujui');
    const tolak = await assign('Target HTTP Tolak');

    as(null);
    expect((await post(r.revisi, setuju, { targetUsulan: 5 })).status).toBe(401);
    expect((await post(r.approve, setuju)).status).toBe(401);
    expect((await post(r.reject, setuju)).status).toBe(401);

    as(sumber.ketua);
    expect((await post(r.revisi, setuju, { targetUsulan: 5 })).status).toBe(403);
    as(target.ketua);
    expect((await post(r.revisi, 'x', { targetUsulan: 5 })).status).toBe(400);
    expect((await post(r.revisi, setuju, { targetUsulan: -5 })).status).toBe(400);
    expect((await post(r.revisi, randomUUID(), { targetUsulan: 5 })).status).toBe(404);
    const diajukan = await post(r.revisi, setuju, { targetUsulan: 6 });
    expect(diajukan.status).toBe(200);
    expect(diajukan.json.data).toMatchObject({ status: 'USULAN_REVISI', targetUsulan: 6 });
    expect((await post(r.revisi, tolak, { targetUsulan: 4 })).status).toBe(200);

    // setujui/tolak hanya Ketua Tim sumber
    expect((await post(r.approve, setuju)).status).toBe(403);
    expect((await post(r.reject, tolak)).status).toBe(403);
    as(sumber.ketua);
    expect((await post(r.approve, 'x')).status).toBe(400);
    expect((await post(r.reject, 'x')).status).toBe(400);
    expect((await post(r.approve, randomUUID())).status).toBe(404);
    expect((await post(r.reject, randomUUID())).status).toBe(404);

    const disetujui = await post(r.approve, setuju);
    expect(disetujui.status).toBe(200);
    expect(disetujui.json.data).toMatchObject({ status: 'DISETUJUI', targetNilai: 6 });

    const ditolak = await post(r.reject, tolak);
    expect(ditolak.status).toBe(200);
    expect(ditolak.json.data).toMatchObject({ status: 'DITOLAK', targetNilai: 10 });
  });
});
