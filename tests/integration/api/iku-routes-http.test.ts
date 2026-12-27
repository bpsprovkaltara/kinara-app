/**
 * HTTP IKU — route list/create/detail/update/delete serta kaskade
 * turunkan → terima → revisi (approve/reject) dengan auth di-mock dan
 * PostgreSQL asli. Fokus: kontrak boundary (401/403/400/404) dan scoping unit.
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, invoke, sessionFor, type Actor, type RouteHandler } from '../../utils/route-harness';
import { createTestPeriode, createTestTim } from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const routes: Record<string, RouteHandler> = {};

let kepalaProv: Actor;
let kepalaKab: Actor;
let umumProv: Actor;
let pegawaiProv: Actor;
let ketuaProv: Actor;
let periodeId: string;
let provUnitId: string;
let kabUnitId: string;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

let ikuSeq = 10;
// Kode unik per IKU: partial unique index (periode, unit, code) untuk record aktif.
async function createProvIku(name = 'IKU HTTP Induk') {
  return prisma.iKU.create({
    data: { periodeId, unitKerjaId: provUnitId, code: `IKU-${ikuSeq++}`, name, target: 90, sortOrder: 1 },
  });
}

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const list = await import('@/app/api/v1/iku/route');
  const detail = await import('@/app/api/v1/iku/[id]/route');
  routes.list = list.GET;
  routes.create = list.POST;
  routes.get = detail.GET;
  routes.patch = detail.PATCH;
  routes.delete = detail.DELETE;
  routes.turunkan = (await import('@/app/api/v1/iku/[id]/turunkan/route')).POST;
  routes.terima = (await import('@/app/api/v1/iku/[id]/terima/route')).POST;
  routes.revisi = (await import('@/app/api/v1/iku/[id]/revisi/route')).POST;
  routes.approve = (await import('@/app/api/v1/iku/[id]/revisi/approve/route')).POST;
  routes.reject = (await import('@/app/api/v1/iku/[id]/revisi/reject/route')).POST;

  const prov = await prisma.unitKerja.create({
    data: { name: 'Test HTTP Provinsi', code: `UK-TEST-PROV-${Date.now()}`, jenisSatker: 'PROVINSI' },
  });
  const kab = await prisma.unitKerja.create({
    data: { name: 'Test HTTP Kabupaten', code: `UK-TEST-KAB-${Date.now()}`, jenisSatker: 'KABKOTA', indukId: prov.id },
  });
  provUnitId = prov.id;
  kabUnitId = kab.id;
  const provRef = { id: prov.id, code: prov.code, name: prov.name };
  const kabRef = { id: kab.id, code: kab.code, name: kab.name };
  kepalaProv = await createActor(prisma, provRef, 'KEPALA');
  kepalaKab = await createActor(prisma, kabRef, 'KEPALA');
  umumProv = await createActor(prisma, provRef, 'UMUM');
  pegawaiProv = await createActor(prisma, provRef, 'PEGAWAI');
  periodeId = (await createTestPeriode(prisma, { name: 'Periode HTTP IKU' })).id;
  // Ketua tim ber-role PEGAWAI: akses baca IKU berasal dari keanggotaan tim aktif.
  ketuaProv = await createActor(prisma, provRef, 'PEGAWAI');
  const timKetua = await createTestTim(prisma, { name: 'Tim HTTP IKU Ketua', unitKerjaId: prov.id, periodeId });
  await addTeamMembership(prisma, { timId: timKetua.id, pegawaiId: ketuaProv.id, isKetua: true });
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('GET/POST /api/v1/iku', () => {
  it('menolak tanpa session, role tanpa akses IKU, dan filter tidak valid', async () => {
    as(null);
    expect((await invoke(routes.list)).status).toBe(401);
    expect((await invoke(routes.create, { method: 'POST', body: {} })).status).toBe(401);

    as(pegawaiProv);
    expect((await invoke(routes.list)).status).toBe(403);

    // Ketua tim aktif boleh membaca daftar IKU walau role-nya PEGAWAI.
    as(ketuaProv);
    expect((await invoke(routes.list)).status).toBe(200);

    as(umumProv);
    const invalid = await invoke(routes.list, { path: '/api/v1/iku?limit=0' });
    expect(invalid.status).toBe(400);
    expect(invalid.json.code).toBe('VALIDATION_ERROR');
  });

  it('KEPALA membuat IKU untuk unitnya sendiri; non-KEPALA, payload invalid, dan unit lain ditolak', async () => {
    const payload = { periodeId, code: 'IKU-07', name: 'IKU HTTP Dibuat', target: 75, unitKerjaId: provUnitId };

    as(umumProv);
    expect((await invoke(routes.create, { method: 'POST', body: payload })).status).toBe(403);

    as(kepalaProv);
    expect((await invoke(routes.create, { method: 'POST', body: { ...payload, target: 101 } })).status).toBe(400);
    expect((await invoke(routes.create, { method: 'POST', body: { ...payload, code: 'X-1' } })).status).toBe(400);

    as(kepalaKab);
    const otherUnit = await invoke(routes.create, { method: 'POST', body: payload });
    expect(otherUnit.status).toBe(403);

    as(kepalaProv);
    const res = await invoke(routes.create, { method: 'POST', body: payload });
    expect(res.status).toBe(201);
    expect(res.json.data).toMatchObject({ name: 'IKU HTTP Dibuat', target: 75, unitKerjaId: provUnitId });
  });

  it('mengisi unit aktor jika unit tidak dikirim, sehingga IKU tanpa tim muncul dalam daftar', async () => {
    as(kepalaKab);
    const created = await invoke(routes.create, {
      method: 'POST',
      body: { periodeId, name: 'IKU audit tanpa tim', target: 84 },
    });
    expect(created.status).toBe(201);
    expect(created.json.data.unitKerjaId).toBe(kabUnitId);

    const res = await invoke(routes.list, { path: `/api/v1/iku?periodeId=${periodeId}&search=audit` });
    expect(res.status).toBe(200);
    expect(res.json.data.map((iku: { id: string }) => iku.id)).toContain(created.json.data.id);
  });

  it('membatasi daftar sesuai unit: Prov melihat turunan, Kab hanya unit sendiri', async () => {
    const induk = await createProvIku('IKU HTTP Scope');
    const anak = await prisma.iKU.create({
      data: { periodeId, unitKerjaId: kabUnitId, code: induk.code, name: 'IKU HTTP Scope', target: 90, indukIkuId: induk.id, statusPenurunan: 'DITUGASKAN' },
    });
    const path = `/api/v1/iku?periodeId=${periodeId}&search=Scope`;

    as(kepalaProv);
    const prov = await invoke(routes.list, { path });
    expect(prov.status).toBe(200);
    expect(prov.json.data.map((i: { id: string }) => i.id).sort()).toEqual([induk.id, anak.id].sort());
    expect(prov.json.total).toBe(2);

    as(kepalaKab);
    const kab = await invoke(routes.list, { path });
    expect(kab.json.data.map((i: { id: string }) => i.id)).toEqual([anak.id]);
  });
});

describe('GET/PATCH/DELETE /api/v1/iku/[id]', () => {
  it('detail: validasi id, 404, dan penolakan lintas unit', async () => {
    const iku = await createProvIku();

    as(kepalaProv);
    expect((await invoke(routes.get, { params: { id: 'bukan-uuid' } })).status).toBe(400);
    expect((await invoke(routes.get, { params: { id: randomUUID() } })).status).toBe(404);
    const ok = await invoke(routes.get, { params: { id: iku.id } });
    expect(ok.status).toBe(200);
    expect(ok.json.data.id).toBe(iku.id);

    as(kepalaKab);
    expect((await invoke(routes.get, { params: { id: iku.id } })).status).toBe(403);

    as(null);
    expect((await invoke(routes.get, { params: { id: iku.id } })).status).toBe(401);
    as(pegawaiProv);
    expect((await invoke(routes.get, { params: { id: iku.id } })).status).toBe(403);
  });

  it('update hanya oleh KEPALA unit pemilik dengan payload valid', async () => {
    const iku = await createProvIku();
    const params = { id: iku.id };

    as(null);
    expect((await invoke(routes.patch, { method: 'PATCH', params, body: {} })).status).toBe(401);
    as(umumProv);
    expect((await invoke(routes.patch, { method: 'PATCH', params, body: { name: 'X' } })).status).toBe(403);

    as(kepalaProv);
    expect((await invoke(routes.patch, { method: 'PATCH', params: { id: 'x' }, body: {} })).status).toBe(400);
    expect((await invoke(routes.patch, { method: 'PATCH', params, body: { target: -1 } })).status).toBe(400);
    expect((await invoke(routes.patch, { method: 'PATCH', params: { id: randomUUID() }, body: { name: 'X' } })).status).toBe(404);

    as(kepalaKab);
    expect((await invoke(routes.patch, { method: 'PATCH', params, body: { name: 'X' } })).status).toBe(403);

    as(kepalaProv);
    const res = await invoke(routes.patch, { method: 'PATCH', params, body: { name: 'IKU HTTP Diubah', target: 60 } });
    expect(res.status).toBe(200);
    expect(res.json.data).toMatchObject({ name: 'IKU HTTP Diubah', target: 60 });
  });

  it('delete melakukan soft delete dan hanya oleh KEPALA unit pemilik', async () => {
    const iku = await createProvIku();
    const params = { id: iku.id };

    as(null);
    expect((await invoke(routes.delete, { method: 'DELETE', params })).status).toBe(401);
    as(umumProv);
    expect((await invoke(routes.delete, { method: 'DELETE', params })).status).toBe(403);
    as(kepalaKab);
    expect((await invoke(routes.delete, { method: 'DELETE', params })).status).toBe(403);

    as(kepalaProv);
    expect((await invoke(routes.delete, { method: 'DELETE', params: { id: 'x' } })).status).toBe(400);
    const res = await invoke(routes.delete, { method: 'DELETE', params });
    expect(res.status).toBe(200);
    expect((await prisma.iKU.findUnique({ where: { id: iku.id } }))?.deletedAt).toBeInstanceOf(Date);
    expect((await invoke(routes.get, { params })).status).toBe(404);
  });
});

describe('Kaskade IKU via HTTP', () => {
  const post = (route: RouteHandler, id: string, body?: unknown) => invoke(route, { method: 'POST', params: { id }, body });

  it('turunkan: hanya KEPALA unit induk, idempoten pada pemanggilan ulang', async () => {
    const induk = await createProvIku('IKU HTTP Turunkan');

    as(null);
    expect((await post(routes.turunkan, induk.id)).status).toBe(401);
    as(umumProv);
    expect((await post(routes.turunkan, induk.id)).status).toBe(403);
    as(kepalaKab);
    expect((await post(routes.turunkan, induk.id)).status).toBe(403);

    as(kepalaProv);
    expect((await post(routes.turunkan, 'x')).status).toBe(400);
    const first = await post(routes.turunkan, induk.id);
    expect(first.status).toBe(200);
    expect(first.json.data.skipped).toBe(0);
    expect(first.json.data.created).toHaveLength(1);
    expect(first.json.data.created[0]).toMatchObject({ unitKerjaId: kabUnitId, indukIkuId: induk.id, statusPenurunan: 'DITUGASKAN' });

    const again = await post(routes.turunkan, induk.id);
    expect(again.json.data).toMatchObject({ created: [], skipped: 1 });
  });

  it('terima → ajukan revisi → setujui mengubah target; tolak mempertahankan target', async () => {
    const induk = await createProvIku('IKU HTTP Revisi');
    as(kepalaProv);
    const anakId: string = (await post(routes.turunkan, induk.id)).json.data.created[0].id;

    // terima oleh KEPALA Kab
    as(umumProv);
    expect((await post(routes.terima, anakId)).status).toBe(403);
    as(kepalaKab);
    expect((await post(routes.terima, 'x')).status).toBe(400);
    const diterima = await post(routes.terima, anakId);
    expect(diterima.status).toBe(200);
    expect(diterima.json.data.statusPenurunan).toBe('DITERIMA');

    // ajukan revisi: validasi body dan aktor
    expect((await post(routes.revisi, anakId, { targetUsulan: 150 })).status).toBe(400);
    expect((await post(routes.revisi, 'x', { targetUsulan: 50 })).status).toBe(400);
    as(kepalaProv);
    expect((await post(routes.revisi, anakId, { targetUsulan: 50 })).status).toBe(403);
    as(umumProv);
    expect((await post(routes.revisi, anakId, { targetUsulan: 50 })).status).toBe(403);
    as(kepalaKab);
    const diajukan = await post(routes.revisi, anakId, { targetUsulan: 70 });
    expect(diajukan.status).toBe(200);
    expect(diajukan.json.data).toMatchObject({ targetUsulan: 70 });

    // setujui: hanya KEPALA induk
    as(kepalaKab);
    expect((await post(routes.approve, anakId)).status).toBe(403);
    as(kepalaProv);
    expect((await post(routes.approve, 'x')).status).toBe(400);
    const disetujui = await post(routes.approve, anakId);
    expect(disetujui.status).toBe(200);
    expect(disetujui.json.data).toMatchObject({ target: 70, statusPenurunan: 'DISETUJUI' });

    // tolak: IKU anak lain (DISETUJUI adalah status akhir alur revisi)
    as(kepalaProv);
    const indukLain = await createProvIku('IKU HTTP Tolak');
    const anakLainId: string = (await post(routes.turunkan, indukLain.id)).json.data.created[0].id;
    as(kepalaKab);
    expect((await post(routes.revisi, anakLainId, { targetUsulan: 40 })).status).toBe(200);
    as(umumProv);
    expect((await post(routes.reject, anakLainId)).status).toBe(403);
    as(kepalaProv);
    expect((await post(routes.reject, 'x')).status).toBe(400);
    const ditolak = await post(routes.reject, anakLainId);
    expect(ditolak.status).toBe(200);
    expect(ditolak.json.data).toMatchObject({ target: 90, statusPenurunan: 'DITOLAK' });

    as(null);
    for (const route of [routes.terima, routes.revisi, routes.approve, routes.reject]) {
      expect((await post(route, anakId, { targetUsulan: 10 })).status).toBe(401);
    }
  });

  it('transisi status yang tidak sah → 409 CONFLICT, bukan 500', async () => {
    const induk = await createProvIku('IKU HTTP Transisi');
    as(kepalaProv);
    const anakId: string = (await post(routes.turunkan, induk.id)).json.data.created[0].id;

    as(kepalaKab);
    expect((await post(routes.terima, anakId)).status).toBe(200);
    // Menerima ulang dari DITERIMA.
    const terimaUlang = await post(routes.terima, anakId);
    expect(terimaUlang.status).toBe(409);
    expect(terimaUlang.json.code).toBe('CONFLICT');

    expect((await post(routes.revisi, anakId, { targetUsulan: 60 })).status).toBe(200);
    as(kepalaProv);
    expect((await post(routes.approve, anakId)).status).toBe(200);
    // Mengajukan revisi dari DISETUJUI (status akhir alur revisi).
    as(kepalaKab);
    const revisiUlang = await post(routes.revisi, anakId, { targetUsulan: 50 });
    expect(revisiUlang.status).toBe(409);
    expect(revisiUlang.json.code).toBe('CONFLICT');

    // Menyetujui/menolak revisi yang tidak sedang diajukan (status DISETUJUI).
    as(kepalaProv);
    for (const route of [routes.approve, routes.reject]) {
      const res = await post(route, anakId);
      expect(res.status).toBe(409);
      expect(res.json.code).toBe('CONFLICT');
    }

    // Status tidak berubah oleh percobaan yang ditolak.
    const saved = await prisma.iKU.findUniqueOrThrow({ where: { id: anakId } });
    expect(saved.statusPenurunan).toBe('DISETUJUI');
    expect(Number(saved.target)).toBe(60); // kolom Decimal(5,2)
  });
});

describe('Super Admin: IKU semua satker (ADR 0013)', () => {
  it('membuat, membaca, mengubah, menurunkan, dan memutus revisi IKU satker mana pun', async () => {
    const lain = await prisma.unitKerja.create({ data: { name: 'Test HTTP Satker Super Admin', code: `UK-TEST-SA-${Date.now()}` } });
    // Satker aktor tidak punya hubungan dengan Prov maupun Kab pemilik IKU.
    const superAdmin = await createActor(prisma, { id: lain.id, code: lain.code, name: lain.name }, 'SUPER_ADMIN');
    as(superAdmin);

    const created = await invoke(routes.create, {
      method: 'POST',
      body: { periodeId, code: 'IKU-91', name: 'IKU Super Admin', target: 80, unitKerjaId: provUnitId },
    });
    expect(created.status).toBe(201);
    const params = { id: created.json.data.id as string };
    expect((await invoke(routes.get, { params })).status).toBe(200);
    expect((await invoke(routes.patch, { method: 'PATCH', params, body: { target: 85 } })).status).toBe(200);
    const list = await invoke(routes.list, { path: `/api/v1/iku?periodeId=${periodeId}&search=IKU%20Super%20Admin` });
    expect(list.json.data.map((iku: { id: string }) => iku.id)).toContain(params.id);

    // Diturunkan ke satker di bawah pemilik IKU, bukan di bawah satker aktor.
    const turunan = await invoke(routes.turunkan, { method: 'POST', params });
    expect(turunan.status).toBe(200);
    const anak = await prisma.iKU.findFirstOrThrow({ where: { indukIkuId: params.id } });
    expect(anak.unitKerjaId).toBe(kabUnitId);
    const anakParams = { id: anak.id };

    expect((await invoke(routes.revisi, { method: 'POST', params: anakParams, body: { targetUsulan: 70 } })).status).toBe(200);
    expect((await invoke(routes.reject, { method: 'POST', params: anakParams })).status).toBe(200);
    expect((await invoke(routes.revisi, { method: 'POST', params: anakParams, body: { targetUsulan: 65 } })).status).toBe(200);
    const approved = await invoke(routes.approve, { method: 'POST', params: anakParams });
    expect(approved.status).toBe(200);
    expect(approved.json.data.target).toBe(65);

    expect((await invoke(routes.delete, { method: 'DELETE', params: anakParams })).status).toBe(200);
  });

  it('Kepala satker lain tetap ditolak', async () => {
    const induk = await createProvIku('IKU Super Admin Batas');
    as(kepalaKab);
    expect((await invoke(routes.turunkan, { method: 'POST', params: { id: induk.id } })).status).toBe(403);
    expect((await invoke(routes.patch, { method: 'PATCH', params: { id: induk.id }, body: { target: 10 } })).status).toBe(403);
  });
});
