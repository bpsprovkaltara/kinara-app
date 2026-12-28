/**
 * WhatsApp lewat new-reminder dari ujung ke ujung: peristiwa mencatat pesan dalam transaksinya,
 * pengiriman ke gateway tiruan, callback bertanda tangan, dan daftar gagal khusus Super Admin.
 */
import { createHmac, randomUUID } from 'crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import * as nextServer from 'next/server';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
// Di luar request Next, after() melempar; jalankan langsung dan tunggu hasilnya di tes.
const afterJobs: Promise<unknown>[] = [];
vi.mock('next/server', () => ({ ...nextServer, after: (job: () => Promise<unknown>) => { afterJobs.push(job()); } }));

const SECRET = 'rahasia-webhook-uji';
const CRON_SECRET = 'cron-uji-0123456789abcdef';
const ENV = ['NEW_REMINDER_BASE_URL', 'NEW_REMINDER_API_KEY', 'NEW_REMINDER_WEBHOOK_SECRET', 'CRON_SECRET', 'FIREBASE_SERVICE_ACCOUNT'] as const;
const originalEnv = ENV.map((key) => process.env[key]);

const prisma = new PrismaClient();
const r: Record<string, RouteHandler> = {};
let webhook: (request: Request) => Promise<Response>;
let auth: ReturnType<typeof vi.fn>;
let fx: OrgFixture;
let superAdmin: Actor;

const sent: Array<{ path: string; body: any }> = [];
let gatewayDown = false;
const accept = (item: any) => {
  sent.push({ path: '', body: item });
  return { notification: { id: `n-${item.idempotencyKey}`, status: 'QUEUED' }, deduplicated: false };
};
const gateway = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  async fetch(req) {
    if (gatewayDown) return new Response('rusak', { status: 503 });
    const body = await req.json() as any;
    if (!new URL(req.url).pathname.endsWith('/batch')) return Response.json({ ok: true, ...accept(body) }, { status: 202 });
    return Response.json({ ok: true, results: body.items.map((item: any, index: number) => ({ index, ok: true, ...accept(item) })) });
  },
});

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const messages = () => prisma.whatsappMessage.findMany({ orderBy: { createdAt: 'asc' } });
const cron = (route: RouteHandler) => invoke(route, { method: 'POST', headers: { 'x-cron-secret': CRON_SECRET } });

async function callback(payload: unknown, signature?: string) {
  const body = JSON.stringify(payload);
  return webhook(new Request('http://localhost/api/webhook/new-reminder', {
    method: 'POST',
    body,
    headers: { 'x-signature': signature ?? `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}` },
  }));
}

/** Pengiriman berjalan di latar; tunggu sampai tidak ada lagi yang PENDING. */
async function settled() {
  await Promise.all(afterJobs.splice(0));
  for (let i = 0; i < 100; i += 1) {
    if ((await prisma.whatsappMessage.count({ where: { status: 'PENDING' } })) === 0) return;
    await Bun.sleep(20);
  }
  throw new Error('masih ada pesan PENDING');
}

const buatAktivitas = (data: Record<string, unknown> = {}) => prisma.aktivitas.create({
  data: { rkAnggotaId: fx.rkAnggota.id, kegiatanId: fx.kegiatan.id, code: `ACT-WA-${randomUUID().slice(0, 8)}`, name: 'RAHASIA nama aktivitas', status: 'REVIEW', ...data },
});

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  Object.assign(r, {
    verify: (await import('@/app/api/v1/aktivitas/[id]/verify/route')).POST,
    patch: (await import('@/app/api/v1/aktivitas/[id]/route')).PATCH,
    bulk: (await import('@/app/api/v1/aktivitas/bulk/route')).POST,
    addAnggota: (await import('@/app/api/v1/rk-anggota/[id]/anggota/route')).POST,
    createRk: (await import('@/app/api/v1/rk-anggota/route')).POST,
    deadline: (await import('@/app/api/v1/cron/notifikasi/deadline/route')).POST,
    retry: (await import('@/app/api/v1/cron/notifikasi/whatsapp/route')).POST,
    failures: (await import('@/app/api/v1/integrations/whatsapp/failures/route')).GET,
  });
  webhook = (await import('@/app/api/webhook/new-reminder/route')).POST;
  fx = await createOrgFixture(prisma, 'WhatsApp');
  superAdmin = await createActor(prisma, fx.anggota.unitKerja, 'SUPER_ADMIN');
  for (const actor of [fx.anggota, fx.ketua, fx.outsider]) {
    await prisma.pegawai.update({ where: { id: actor.id }, data: { menaraPegawaiId: `menara-${actor.id}` } });
  }
});

beforeEach(async () => {
  process.env.NEW_REMINDER_BASE_URL = gateway.url.origin;
  process.env.NEW_REMINDER_API_KEY = 'kunci-uji';
  process.env.NEW_REMINDER_WEBHOOK_SECRET = SECRET;
  process.env.CRON_SECRET = CRON_SECRET;
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  gatewayDown = false;
  sent.length = 0;
  await prisma.whatsappMessage.deleteMany();
  await prisma.deviceToken.deleteMany();
});

afterAll(async () => {
  ENV.forEach((key, i) => { if (originalEnv[i] === undefined) delete process.env[key]; else process.env[key] = originalEnv[i]; });
  gateway.stop(true);
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('Aktivitas dikembalikan', () => {
  async function denganBuktiDitolak() {
    const akt = await buatAktivitas();
    await prisma.aktivitasLampiran.create({ data: { aktivitasId: akt.id, jenis: 'LINK', judul: 'Bukti', url: 'https://example.com', status: 'REJECTED' } });
    return akt;
  }

  it('verifikasi dengan bukti ditolak mengabari anggota RK tanpa membawa isi pekerjaan', async () => {
    const akt = await denganBuktiDitolak();
    as(fx.ketua);
    const res = await invoke(r.verify, { method: 'POST', params: { id: akt.id }, body: { rentangNilai: 'NILAI_95_100' } });
    expect(res.json.outcome).toBe('REVISI');
    await settled();
    const [message] = await messages();
    expect(message).toMatchObject({ pegawaiId: fx.anggota.id, event: 'AKTIVITAS_DIKEMBALIKAN', status: 'ACCEPTED', attemptCount: 1 });
    expect(sent[0].body).toMatchObject({
      recipient: { menaraPegawaiId: `menara-${fx.anggota.id}` },
      idempotencyKey: `kinara:whatsapp:${message.id}:aktivitas_dikembalikan`,
    });
    expect(JSON.stringify(sent)).not.toContain('RAHASIA');
  });

  it('dua permintaan bersamaan hanya mengabari sekali', async () => {
    const { resolveAktivitasRepository } = await import('@/application/composition/aktivitas');
    const akt = await buatAktivitas();
    await Promise.all([1, 2].map(() => resolveAktivitasRepository().kembalikanUntukRevisi(akt.id)));
    expect(await messages()).toHaveLength(1);
  });

  it('ubah status lewat PATCH: hanya ketua, dan hanya dari aktivitas yang sudah diserahkan', async () => {
    const patch = async (actor: Actor, status: string) => {
      const akt = await buatAktivitas({ status });
      as(actor);
      expect((await invoke(r.patch, { method: 'PATCH', params: { id: akt.id }, body: { status: 'REVISI' } })).status).toBe(200);
    };
    await patch(fx.anggota, 'REVIEW');
    await patch(fx.ketua, 'TODO');
    expect(await messages()).toHaveLength(0);
    await patch(fx.ketua, 'REVIEW');
    expect(await messages()).toHaveLength(1);
    await settled();
  });

  it('gateway rusak tidak menggagalkan aksi; cron mengirim ulang dengan kunci yang sama', async () => {
    gatewayDown = true;
    const akt = await denganBuktiDitolak();
    as(fx.ketua);
    expect((await invoke(r.verify, { method: 'POST', params: { id: akt.id }, body: { rentangNilai: 'NILAI_95_100' } })).status).toBe(200);
    for (let i = 0; i < 100 && !(await messages())[0]?.reason; i += 1) await Bun.sleep(20);
    const [pending] = await messages();
    expect(pending).toMatchObject({ status: 'PENDING', attemptCount: 1 });
    expect(pending.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 30_000);

    gatewayDown = false;
    expect((await cron(r.retry)).json.data).toEqual({ configured: true, claimed: 0, accepted: 0, unsaved: 0 });
    await prisma.whatsappMessage.updateMany({ data: { nextAttemptAt: new Date(Date.now() - 1000) } });
    expect((await cron(r.retry)).json.data).toEqual({ configured: true, claimed: 1, accepted: 1, unsaved: 0 });
    expect(sent.map(({ body }) => body.idempotencyKey)).toEqual([`kinara:whatsapp:${pending.id}:aktivitas_dikembalikan`]);
  });

  it('tanpa konfigurasi tidak ada yang dicatat', async () => {
    delete process.env.NEW_REMINDER_WEBHOOK_SECRET;
    const akt = await denganBuktiDitolak();
    as(fx.ketua);
    expect((await invoke(r.verify, { method: 'POST', params: { id: akt.id }, body: { rentangNilai: 'NILAI_95_100' } })).status).toBe(200);
    expect(await messages()).toHaveLength(0);
    expect((await cron(r.retry)).json.data).toEqual({ configured: false });
  });
});

describe('Penugasan baru', () => {
  it('delegasi massal memberi satu pesan per pegawai dan tidak mengabari anggota yang sudah dikeluarkan', async () => {
    await prisma.anggotaRKAnggota.create({ data: { rkAnggotaId: fx.rkAnggota.id, pegawaiId: fx.outsider.id, deletedAt: new Date() } });
    as(fx.ketua);
    const tasks = ['Satu', 'Dua', 'Tiga'].map((name) => ({ rkAnggotaId: fx.rkAnggota.id, kegiatanId: fx.kegiatan.id, name: `WA ${name}` }));
    expect((await invoke(r.bulk, { method: 'POST', body: { tasks } })).status).toBe(201);
    await settled();
    expect((await messages()).map(({ pegawaiId, event }) => [pegawaiId, event])).toEqual([[fx.anggota.id, 'PENUGASAN_BARU']]);
  });

  it('RK Anggota baru dan anggota tambahan ikut dikabari; pegawai tanpa ID Menara tercatat gagal', async () => {
    as(fx.ketua);
    const rk = await invoke(r.createRk, { method: 'POST', body: { proyekId: fx.proyek.id, name: 'RK WhatsApp', pegawaiIds: [fx.anggota.id] } });
    expect(rk.status).toBe(201);
    const added = await invoke(r.addAnggota, { method: 'POST', params: { id: rk.json.data.id }, body: { pegawaiIds: [fx.anggota.id, fx.ketua.id, fx.atasan.id] } });
    expect(added.status).toBe(201);
    await settled();
    const byPegawai = Object.fromEntries((await messages()).map((m) => [m.pegawaiId, [m.status, m.reason]]));
    expect(byPegawai).toEqual({
      [fx.anggota.id]: ['ACCEPTED', null],
      [fx.ketua.id]: ['ACCEPTED', null],
      [fx.atasan.id]: ['FAILED', 'missing_menara_id'],
    });
  });

  it('dilewati bila pegawai punya push Android; tetap dikirim bila tokennya ternyata mati', async () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = 'ada';
    const token = await prisma.deviceToken.create({ data: { pegawaiId: fx.anggota.id, token: `token-${randomUUID()}` } });
    const buat = (menitLalu: number) => prisma.whatsappMessage.create({
      data: { pegawaiId: fx.anggota.id, event: 'PENUGASAN_BARU', createdAt: new Date(Date.now() - menitLalu * 60_000) },
    });
    const lama = await buat(21);
    const baru = await buat(0);
    await cron(r.retry);
    const status = async (id: string) => (await prisma.whatsappMessage.findUniqueOrThrow({ where: { id } })).status;
    expect([await status(lama.id), await status(baru.id)]).toEqual(['SKIPPED', 'PENDING']);
    expect(sent).toHaveLength(0);

    await prisma.deviceToken.delete({ where: { id: token.id } });
    await prisma.whatsappMessage.update({ where: { id: baru.id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
    await cron(r.retry);
    expect(await status(baru.id)).toBe('ACCEPTED');
  });

  it('pegawai nonaktif yang masih tercatat di RK tidak dikabari', async () => {
    const { recordWhatsappMessages } = await import('@/infrastructure/database/services/whatsapp-outbox');
    const pensiun = await createActor(prisma, fx.anggota.unitKerja, 'PEGAWAI', { status: 'PENSIUN' });
    const dihapus = await createActor(prisma, fx.anggota.unitKerja, 'PEGAWAI', { deletedAt: new Date() });
    await prisma.$transaction((tx) => recordWhatsappMessages(tx, 'PENUGASAN_BARU', [pensiun.id, dihapus.id, fx.anggota.id, fx.anggota.id]));
    expect((await messages()).map(({ pegawaiId }) => pegawaiId)).toEqual([fx.anggota.id]);
  });
});

it('antrean yang diambil dua proses bersamaan tidak terbagi dua kali', async () => {
  const { PrismaWhatsappMessageStore } = await import('@/infrastructure/database/repositories/PrismaWhatsappMessageStore');
  await prisma.whatsappMessage.createMany({ data: Array.from({ length: 20 }, () => ({ pegawaiId: fx.anggota.id, event: 'PENUGASAN_BARU' as const })) });
  const store = new PrismaWhatsappMessageStore(prisma);
  const claims = (await Promise.all([1, 2, 3].map(() => store.claimDue(new Date(), 10)))).flat();
  expect(claims).toHaveLength(20);
  expect(new Set(claims.map(({ id }) => id)).size).toBe(20);
});

it('tenggat besok: klaim ulang digest yang sama tidak menambah pesan kedua', async () => {
  const { PrismaDeadlineDeliveryStore } = await import('@/infrastructure/database/services/PrismaDeadlineDeliveryStore');
  const now = new Date('2026-12-28T01:00:00Z'); // 08.00 WIB
  await prisma.unitKerja.update({ where: { id: fx.anggota.unitKerja.id }, data: { timezone: 'Asia/Jakarta' } });
  await buatAktivitas({ status: 'TODO', dueDate: new Date('2026-12-29') });
  await buatAktivitas({ status: 'TODO', dueDate: new Date('2026-12-29') });
  const store = new PrismaDeadlineDeliveryStore(prisma);
  const [claim] = await store.claimDueDeliveries(now);
  await store.markFailed(claim.id, 'PUSH_SEND_ERROR');
  expect(await store.claimDueDeliveries(now)).toHaveLength(1);
  const rows = await messages();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ id: claim.id, pegawaiId: fx.anggota.id, event: 'TENGGAT_BESOK', createdAt: now });

  // Cron tenggat mengirim pesan yang jatuh tempo setelah push selesai.
  await prisma.whatsappMessage.create({ data: { pegawaiId: fx.anggota.id, event: 'PENUGASAN_BARU' } });
  await prisma.whatsappMessage.delete({ where: { id: claim.id } });
  expect((await cron(r.deadline)).status).toBe(200);
  await settled();
  expect(sent).toHaveLength(1);
});

describe('Callback dan daftar gagal', () => {
  const buat = (data: Record<string, unknown> = {}) => prisma.whatsappMessage.create({
    data: { pegawaiId: fx.anggota.id, event: 'PENUGASAN_BARU', status: 'ACCEPTED', notificationId: `n-${randomUUID()}`, ...data },
  });
  const statusOf = async (id: string) => {
    const { status, reason } = await prisma.whatsappMessage.findUniqueOrThrow({ where: { id } });
    return [status, reason];
  };

  it('SENT lalu FAILED tercatat gagal, dan callback ulangan tidak mengubahnya', async () => {
    const { id, notificationId } = await buat();
    const kirim = (status: string, error: string | null = null) => callback({ id: notificationId, status, phone: '6281200000001', error });
    expect((await kirim('SENT')).status).toBe(200);
    expect(await statusOf(id)).toEqual(['SENT', null]);
    await kirim('FAILED', 'reachout_restricted');
    await kirim('FAILED', 'reachout_restricted');
    await kirim('SENT');
    expect(await statusOf(id)).toEqual(['FAILED', 'reachout_restricted']);
  });

  it('menolak tanda tangan salah, secret kosong, isi rusak, dan ID yang tidak dikenal', async () => {
    const { id, notificationId } = await buat();
    const payload = { id: notificationId, status: 'FAILED', error: 'gagal ke 6281200000001' };
    expect((await callback(payload, 'sha256=salah')).status).toBe(401);
    delete process.env.NEW_REMINDER_WEBHOOK_SECRET;
    expect((await callback(payload)).status).toBe(401);
    process.env.NEW_REMINDER_WEBHOOK_SECRET = SECRET;
    expect((await callback({ id: notificationId, status: 'QUEUED' })).status).toBe(400);
    expect((await callback({ id: 'n-asing', status: 'SENT' })).status).toBe(404);
    expect(await statusOf(id)).toEqual(['ACCEPTED', null]);
    // Teks bebas bisa memuat nomor telepon, jadi hanya kode yang disimpan.
    expect((await callback(payload)).status).toBe(200);
    expect(await statusOf(id)).toEqual(['FAILED', 'unknown_error']);
  });

  it('daftar gagal hanya untuk Super Admin, termasuk pesan yang tidak pernah dikabari', async () => {
    await buat();
    await buat({ status: 'SENT' });
    await buat({ status: 'FAILED', reason: 'recipient_missing_phone', createdAt: new Date(Date.now() - 1000) });
    const lama = await buat();
    await prisma.$executeRaw`UPDATE whatsapp_messages SET updated_at = now() AT TIME ZONE 'UTC' - INTERVAL '5 hours' WHERE id = ${lama.id}`;

    as(null);
    expect((await invoke(r.failures)).status).toBe(401);
    for (const actor of [fx.kepala, fx.umum, fx.ketua]) {
      as(actor);
      expect((await invoke(r.failures)).status, actor.role).toBe(403);
    }
    as(superAdmin);
    const res = await invoke(r.failures);
    expect(res.json.total).toBe(2);
    expect(res.json.data.configured).toBe(true);
    expect(res.json.data.items.map((item: any) => [item.status, item.reason])).toEqual([['ACCEPTED', null], ['FAILED', 'recipient_missing_phone']]);
    expect(Object.keys(res.json.data.items[0]).sort()).toEqual(['createdAt', 'event', 'id', 'pegawaiNama', 'reason', 'status']);
  });
});
