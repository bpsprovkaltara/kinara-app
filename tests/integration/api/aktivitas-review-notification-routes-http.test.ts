/**
 * HTTP review aktivitas oleh ketua (lampiran approve/reject, mark reviewed,
 * tolak usulan), detail/ubah/hapus aktivitas, notifikasi web, dan device token
 * Android.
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
let fx: OrgFixture;
let other: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

async function aktivitas(data: Record<string, unknown> = {}) {
  return prisma.aktivitas.create({
    data: { rkAnggotaId: fx.rkAnggota.id, kegiatanId: fx.kegiatan.id, code: `ACT-HTTP-${randomUUID().slice(0, 8)}`, name: 'Aktivitas HTTP Review', status: 'REVIEW', ...data },
  });
}

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
  const detail = await import('@/app/api/v1/aktivitas/[id]/route');
  const notif = await import('@/app/api/v1/notifications/route');
  const tokens = await import('@/app/api/v1/device-tokens/route');
  Object.assign(r, {
    approveLampiran: (await import('@/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/approve/route')).POST,
    rejectLampiran: (await import('@/app/api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject/route')).POST,
    rejectProposal: (await import('@/app/api/v1/aktivitas/[id]/reject-proposal/route')).POST,
    markReviewed: (await import('@/app/api/v1/aktivitas/[id]/mark-reviewed/route')).POST,
    get: detail.GET, patch: detail.PATCH, delete: detail.DELETE,
    listNotif: notif.GET, readAll: notif.PATCH,
    readOne: (await import('@/app/api/v1/notifications/[id]/read/route')).PATCH,
    registerToken: tokens.POST, deleteToken: tokens.DELETE,
  });
  fx = await createOrgFixture(prisma, 'Review A');
  other = await createOrgFixture(prisma, 'Review B');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('Review lampiran dan aktivitas oleh ketua', () => {
  it('approve/reject lampiran hanya ketua; reject wajib catatan', async () => {
    const akt = await aktivitas();
    const lampiran = await prisma.aktivitasLampiran.create({ data: { aktivitasId: akt.id, jenis: 'LINK', judul: 'Lampiran HTTP', url: 'https://example.com' } });
    const params = { id: akt.id, lampiranId: lampiran.id };

    as(null);
    expect((await invoke(r.approveLampiran, { method: 'POST', params })).status).toBe(401);
    expect((await invoke(r.rejectLampiran, { method: 'POST', params, body: {} })).status).toBe(401);

    as(fx.anggota);
    expect((await invoke(r.approveLampiran, { method: 'POST', params })).status).toBe(403);
    expect((await invoke(r.rejectLampiran, { method: 'POST', params, body: { catatanRevisi: 'X' } })).status).toBe(403);

    as(fx.ketua);
    expect((await invoke(r.approveLampiran, { method: 'POST', params: { id: akt.id, lampiranId: randomUUID() } })).status).toBe(404);
    expect((await invoke(r.rejectLampiran, { method: 'POST', params, body: { catatanRevisi: '' } })).status).toBe(400);
    const rejected = await invoke(r.rejectLampiran, { method: 'POST', params, body: { catatanRevisi: 'Foto buram' } });
    expect(rejected.status).toBe(200);
    expect(rejected.json.data).toMatchObject({ status: 'REJECTED', catatanRevisi: 'Foto buram', verifiedById: fx.ketua.id });
    const approved = await invoke(r.approveLampiran, { method: 'POST', params });
    expect(approved.status).toBe(200);
    expect(approved.json.data).toMatchObject({ status: 'APPROVED', verifiedById: fx.ketua.id });
  });

  it('ketua tim lain tidak dapat approve/reject lampiran tim ini lewat id aktivitas miliknya', async () => {
    const akt = await aktivitas();
    const lampiran = await prisma.aktivitasLampiran.create({ data: { aktivitasId: akt.id, jenis: 'LINK', judul: 'Lampiran Tim A', url: 'https://example.com/a' } });
    // aktivitas milik tim B: lolos policy ketua untuk other.ketua
    const params = { id: other.aktivitas.id, lampiranId: lampiran.id };

    as(other.ketua);
    expect((await invoke(r.approveLampiran, { method: 'POST', params })).status).toBe(404);
    expect((await invoke(r.rejectLampiran, { method: 'POST', params, body: { catatanRevisi: 'Disabotase' } })).status).toBe(404);
    expect(await prisma.aktivitasLampiran.findUniqueOrThrow({ where: { id: lampiran.id } }))
      .toMatchObject({ status: 'PENDING', verifiedById: null, catatanRevisi: null });
  });

  it('mark reviewed hanya dari status REVIEW', async () => {
    const akt = await aktivitas();
    const params = { id: akt.id };
    as(null);
    expect((await invoke(r.markReviewed, { method: 'POST', params })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.markReviewed, { method: 'POST', params })).status).toBe(403);
    as(fx.ketua);
    const res = await invoke(r.markReviewed, { method: 'POST', params });
    expect(res.status).toBe(200);
    expect(res.json.data.status).toBe('REVIEWED');
    expect((await invoke(r.markReviewed, { method: 'POST', params })).status).toBe(400);
  });

  it('tolak usulan BOTTOM_UP oleh ketua dengan alasan', async () => {
    const usulan = await aktivitas({ status: 'TODO', origin: 'BOTTOM_UP', approvalStatus: 'USULAN' });
    const biasa = await aktivitas({ status: 'TODO' });

    as(null);
    expect((await invoke(r.rejectProposal, { method: 'POST', params: { id: usulan.id }, body: {} })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.rejectProposal, { method: 'POST', params: { id: usulan.id }, body: { rejectionReason: 'X' } })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.rejectProposal, { method: 'POST', params: { id: usulan.id }, body: {} })).status).toBe(400);
    expect((await invoke(r.rejectProposal, { method: 'POST', params: { id: biasa.id }, body: { rejectionReason: 'X' } })).status).toBe(400);
    const res = await invoke(r.rejectProposal, { method: 'POST', params: { id: usulan.id }, body: { rejectionReason: 'Di luar lingkup' } });
    expect(res.status).toBe(200);
    expect(res.json.data.approvalStatus).toBe('DITOLAK');
    const saved = await prisma.aktivitas.findUniqueOrThrow({ where: { id: usulan.id } });
    expect(saved).toMatchObject({ approvalStatus: 'DITOLAK', rejectionReason: 'Di luar lingkup', approvedById: fx.ketua.id });
  });

  it('alasan penolakan dan penolak usulan ikut di respons API, bukan hanya di database', async () => {
    const usulan = await aktivitas({ status: 'TODO', origin: 'BOTTOM_UP', approvalStatus: 'USULAN' });
    as(fx.ketua);
    const res = await invoke(r.rejectProposal, { method: 'POST', params: { id: usulan.id }, body: { rejectionReason: 'Duplikat kegiatan lain' } });
    expect(res.status).toBe(200);
    expect(res.json.data).toMatchObject({ rejectionReason: 'Duplikat kegiatan lain', approvedById: fx.ketua.id });
    expect(res.json.data.approvedAt).toEqual(expect.any(String));

    // Anggota pengusul membaca ulang detail usulannya dan melihat alasannya.
    as(fx.anggota);
    const detail = await invoke(r.get, { params: { id: usulan.id } });
    expect(detail.status).toBe(200);
    expect(detail.json.data).toMatchObject({ approvalStatus: 'DITOLAK', rejectionReason: 'Duplikat kegiatan lain', approvedById: fx.ketua.id });
  });
});

describe('Detail, ubah, dan hapus aktivitas', () => {
  it('detail ber-scope; ubah memvalidasi payload; hapus soft delete', async () => {
    const akt = await aktivitas({ status: 'TODO' });
    const params = { id: akt.id };

    as(null);
    expect((await invoke(r.get, { params })).status).toBe(401);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: {} })).status).toBe(401);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(401);

    as(other.anggota);
    expect((await invoke(r.get, { params })).status).toBe(404);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: { name: 'X' } })).status).toBe(403);
    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(403);

    as(fx.anggota);
    expect((await invoke(r.get, { params })).json.data.id).toBe(akt.id);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: {} })).status).toBe(400);
    expect((await invoke(r.patch, { method: 'PATCH', params, body: { code: 'SALAH' } })).status).toBe(400);
    const patched = await invoke(r.patch, { method: 'PATCH', params, body: { name: 'Aktivitas HTTP Diubah', dueDate: '2026-11-30', startDate: null } });
    expect(patched.status).toBe(200);
    expect(patched.json.data.name).toBe('Aktivitas HTTP Diubah');

    expect((await invoke(r.delete, { method: 'DELETE', params })).status).toBe(200);
    expect((await prisma.aktivitas.findUnique({ where: { id: akt.id } }))?.deletedAt).toBeInstanceOf(Date);
    expect((await invoke(r.get, { params })).status).toBe(404);
  });
});

describe('Notifikasi dan device token', () => {
  it('daftar notifikasi milik user dengan unreadCount; tandai satu dan semua dibaca', async () => {
    const [n1] = await Promise.all([
      prisma.notification.create({ data: { userId: fx.anggota.userId, title: 'Notif HTTP 1', message: 'A' } }),
      prisma.notification.create({ data: { userId: fx.anggota.userId, title: 'Notif HTTP 2', message: 'B' } }),
      prisma.notification.create({ data: { userId: fx.ketua.userId, title: 'Notif HTTP lain', message: 'C' } }),
    ]);

    as(null);
    expect((await invoke(r.listNotif)).status).toBe(401);
    expect((await invoke(r.readAll, { method: 'PATCH' })).status).toBe(401);
    expect((await invoke(r.readOne, { method: 'PATCH', params: { id: n1.id } })).status).toBe(401);

    as(fx.anggota);
    const list = await invoke(r.listNotif, { path: '/api/v1/notifications?limit=1&page=1' });
    expect(list.status).toBe(200);
    expect(list.json.data).toHaveLength(1);
    expect(list.json.total).toBe(2);
    expect((list.json as { unreadCount?: number }).unreadCount).toBe(2);

    // notifikasi milik user lain tidak dapat ditandai
    const foreign = await prisma.notification.findFirstOrThrow({ where: { userId: fx.ketua.userId } });
    expect((await invoke(r.readOne, { method: 'PATCH', params: { id: foreign.id } })).status).toBe(403);
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: foreign.id } })).isRead).toBe(false);
    const one = await invoke(r.readOne, { method: 'PATCH', params: { id: n1.id } });
    expect(one.status).toBe(200);
    expect(one.json.data.isRead).toBe(true);

    const all = await invoke(r.readAll, { method: 'PATCH' });
    expect(all.json.data.count).toBe(1);
    expect((await invoke(r.listNotif)).json as { unreadCount?: number }).toMatchObject({ unreadCount: 0 });
  });

  it('registrasi dan penghapusan device token Android', async () => {
    const token = `fcm-test-${randomUUID()}`;
    as(null);
    expect((await invoke(r.registerToken, { method: 'POST', body: { token, platform: 'ANDROID' } })).status).toBe(401);
    expect((await invoke(r.deleteToken, { method: 'DELETE', body: { token } })).status).toBe(401);

    as(fx.anggota);
    expect((await invoke(r.registerToken, { method: 'POST', body: { token, platform: 'IOS' } })).status).toBe(400);
    expect((await invoke(r.registerToken, { method: 'POST', body: { token, platform: 'ANDROID', extra: 1 } })).status).toBe(400);
    expect((await invoke(r.registerToken, { method: 'POST', body: { token, platform: 'ANDROID' } })).status).toBe(200);
    expect(await prisma.deviceToken.count({ where: { token, pegawaiId: fx.anggota.id } })).toBe(1);
    // registrasi ulang token yang sama tidak menduplikasi
    expect((await invoke(r.registerToken, { method: 'POST', body: { token, platform: 'ANDROID' } })).status).toBe(200);
    expect(await prisma.deviceToken.count({ where: { token } })).toBe(1);

    expect((await invoke(r.deleteToken, { method: 'DELETE', body: {} })).status).toBe(400);
    expect((await invoke(r.deleteToken, { method: 'DELETE', body: { token } })).status).toBe(200);
  });
});
