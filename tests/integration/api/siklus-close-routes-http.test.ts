/**
 * HTTP siklus penugasan: jadwal rilis, penutupan (carry-over aktivitas belum
 * selesai + laporan bulanan otomatis), dan cron auto-assess yang fail-closed.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let other: OrgFixture;
const CRON_SECRET = 'test-cron-secret-0123456789abcdef';

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);

function siklus(data: { start: string; end: string; status?: string; jenis?: string }) {
  return prisma.siklusPenugasan.create({
    data: {
      timId: fx.tim.id,
      periodeKinerjaId: fx.periode.id,
      jenis: (data.jenis ?? 'BULANAN') as never,
      startDate: new Date(data.start),
      endDate: new Date(data.end),
      status: (data.status ?? 'DIRILIS') as never,
    },
  });
}

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  Object.assign(r, {
    schedule: (await import('@/app/api/v1/siklus-penugasan/[id]/schedule-release/route')).POST,
    close: (await import('@/app/api/v1/siklus-penugasan/[id]/close/route')).POST,
    autoAssess: (await import('@/app/api/v1/cron/penugasan/auto-assess/route')).POST,
    list: (await import('@/app/api/v1/siklus-penugasan/route')).GET,
    create: (await import('@/app/api/v1/siklus-penugasan/route')).POST,
  });
  fx = await createOrgFixture(prisma, 'Siklus');
  other = await createOrgFixture(prisma, 'Siklus Lain');
});

afterEach(() => {
  delete process.env.CRON_SECRET;
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('POST /api/v1/siklus-penugasan/[id]/schedule-release', () => {
  it('hanya ketua tim; waktu harus ISO dan di masa depan; status harus bisa dirilis', async () => {
    const draft = await siklus({ start: '2026-07-01', end: '2026-07-31', status: 'DRAFT' });
    const params = { id: draft.id };
    const future = new Date(Date.now() + 86_400_000).toISOString();

    as(null);
    expect((await invoke(r.schedule, { method: 'POST', params, body: { scheduledReleaseAt: future } })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.schedule, { method: 'POST', params, body: { scheduledReleaseAt: future } })).status).toBe(403);

    as(fx.ketua);
    expect((await invoke(r.schedule, { method: 'POST', params, body: { scheduledReleaseAt: 'besok' } })).status).toBe(400);
    expect((await invoke(r.schedule, { method: 'POST', params, body: { scheduledReleaseAt: '2020-01-01T00:00:00Z' } })).status).toBe(400);
    const res = await invoke(r.schedule, { method: 'POST', params, body: { scheduledReleaseAt: future } });
    expect(res.status).toBe(200);
    expect(new Date(res.json.data.scheduledReleaseAt).toISOString()).toBe(future);

    const closed = await siklus({ start: '2026-06-01', end: '2026-06-30', status: 'DITUTUP' });
    expect((await invoke(r.schedule, { method: 'POST', params: { id: closed.id }, body: { scheduledReleaseAt: future } })).status).toBe(400);
  });
});

describe('POST /api/v1/siklus-penugasan/[id]/close', () => {
  it('menutup siklus, membawa aktivitas belum selesai ke siklus berikutnya, dan membuat laporan bulanan', async () => {
    const current = await siklus({ start: '2026-08-01', end: '2026-08-31' });
    const next = await siklus({ start: '2026-09-01', end: '2026-09-30', status: 'DRAFT' });
    const belum = await prisma.aktivitas.create({
      data: { rkAnggotaId: fx.rkAnggota.id, siklusId: current.id, code: 'ACT-HTTP-CO-1', name: 'Aktivitas HTTP Carry', status: 'IN_PROGRESS' },
    });
    await prisma.aktivitas.create({
      data: { rkAnggotaId: fx.rkAnggota.id, siklusId: current.id, code: 'ACT-HTTP-CO-2', name: 'Aktivitas HTTP Selesai', status: 'DONE', completedAt: new Date('2026-08-20') },
    });
    const params = { id: current.id };
    // Siap kirim dan resi KIPAPP milik pegawai tidak ikut direset (spec #223).
    const skp = await prisma.skpPegawai.create({
      data: {
        pegawaiId: fx.anggota.id, kipappSkpId: 'skp-co', tahun: 2026, triwulan: 3, status: 'Sedang dibuat', syncedAt: new Date(),
        rk: { create: { kipappRkId: 'rk-co', jenis: 'UTAMA', nama: 'RK carry-over' } },
      },
      include: { rk: true },
    });
    const milik = { aktivitasId: belum.id, pegawaiId: fx.anggota.id };
    await prisma.aktivitasIsianKirim.create({ data: { ...milik, siapKirimAt: new Date() } });
    await prisma.kipappPelaksanaanReceipt.create({
      data: {
        ...milik, rkSkpId: skp.rk[0].id, tahun: 2026, triwulan: 3, externalId: 'keg-co', payloadHash: 'x'.repeat(64),
        segmentStart: new Date('2026-08-03'), segmentEnd: new Date('2026-08-04'), sentAt: new Date(),
      },
    });

    as(null);
    expect((await invoke(r.close, { method: 'POST', params })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.close, { method: 'POST', params })).status).toBe(403);

    as(fx.ketua);
    const res = await invoke(r.close, { method: 'POST', params, body: { catatanPenutupan: 'Tutup Agustus' } });
    expect(res.status).toBe(200);
    expect(res.json.data).toMatchObject({ status: 'DITUTUP', catatanPenutupan: 'Tutup Agustus' });
    expect(res.json).toMatchObject({ incompleteCount: 1, carryOverCount: 1 });

    // Carry-over memindahkan aktivitas yang sama ke siklus berikutnya dan mereset status.
    const carried = await prisma.aktivitas.findUniqueOrThrow({ where: { id: belum.id } });
    expect(carried).toMatchObject({ siklusId: next.id, status: 'TODO', carryOverCount: 1 });
    expect(await prisma.aktivitasIsianKirim.count({ where: { ...milik, siapKirimAt: { not: null } } })).toBe(1);
    expect(await prisma.kipappPelaksanaanReceipt.count({ where: { ...milik, deletedAt: null } })).toBe(1);

    const laporan = await prisma.laporanBulanan.findMany({ where: { siklusPenugasanId: current.id } });
    expect(laporan.map((l) => l.scope).sort()).toEqual(['PEGAWAI', 'PEGAWAI', 'TIM']);
    expect(laporan.every((l) => l.tahun === 2026 && l.bulan === 8 && l.status === 'FINAL')).toBe(true);

    // menutup ulang ditolak
    expect((await invoke(r.close, { method: 'POST', params })).status).not.toBe(200);
  });
});

describe('POST /api/v1/cron/penugasan/auto-assess', () => {
  it('fail-closed tanpa/dengan secret salah; secret benar memproses siklus tertutup', async () => {
    const path = '/api/v1/cron/penugasan/auto-assess';
    expect((await invoke(r.autoAssess, { method: 'POST', path })).status).toBe(401);

    process.env.CRON_SECRET = CRON_SECRET;
    expect((await invoke(r.autoAssess, { method: 'POST', path })).status).toBe(401);
    expect((await invoke(r.autoAssess, { method: 'POST', path, headers: { 'x-cron-secret': 'salah' } })).status).toBe(401);

    const all = await invoke(r.autoAssess, { method: 'POST', path, headers: { 'x-cron-secret': CRON_SECRET } });
    expect(all.status).toBe(200);
    expect(all.json).toMatchObject({ success: true });
    expect((all.json as { processed?: number }).processed).toBeGreaterThanOrEqual(1);

    const closed = await prisma.siklusPenugasan.findFirstOrThrow({ where: { timId: fx.tim.id, status: 'DITUTUP', catatanPenutupan: 'Tutup Agustus' } });
    const one = await invoke(r.autoAssess, { method: 'POST', path: `${path}?siklusId=${closed.id}`, headers: { 'x-cron-secret': CRON_SECRET } });
    expect(one.status).toBe(200);
    expect(one.json).toMatchObject({ success: true, processed: 1 });
  });
});

describe('GET/POST /api/v1/siklus-penugasan', () => {
  it('daftar dibatasi tim yang dapat diakses; meminta tim lain ditolak', async () => {
    const own = await siklus({ start: '2026-10-01', end: '2026-10-31', status: 'DRAFT' });
    const foreign = await prisma.siklusPenugasan.create({
      data: { timId: other.tim.id, jenis: 'BULANAN', startDate: new Date('2026-10-01'), endDate: new Date('2026-10-31') },
    });

    as(null);
    expect((await invoke(r.list)).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.list, { path: '/api/v1/siklus-penugasan?status=SALAH' })).status).toBe(400);

    const mine = await invoke(r.list);
    expect(mine.status).toBe(200);
    const ids = mine.json.data.map((x: { id: string }) => x.id);
    expect(ids).toContain(own.id);
    expect(ids).not.toContain(foreign.id);
    expect((await invoke(r.list, { path: `/api/v1/siklus-penugasan?timId=${other.tim.id}` })).status).toBe(403);
    expect((await invoke(r.list, { path: `/api/v1/siklus-penugasan?timId=${fx.tim.id}` })).status).toBe(200);

    as(fx.outsider);
    const none = await invoke(r.list);
    expect(none.json).toMatchObject({ data: [], total: 0 });

    as(fx.kepala);
    const all = (await invoke(r.list)).json.data.map((x: { id: string }) => x.id);
    expect(all).toEqual(expect.arrayContaining([own.id, foreign.id]));
  });

  it('membuat siklus hanya oleh ketua tim dengan payload valid', async () => {
    const body = { timId: fx.tim.id, periodeKinerjaId: fx.periode.id, jenis: 'MINGGUAN', startDate: '2026-11-02', endDate: '2026-11-08' };
    as(null);
    expect((await invoke(r.create, { method: 'POST', body })).status).toBe(401);
    as(fx.anggota);
    expect((await invoke(r.create, { method: 'POST', body })).status).toBe(403);
    as(fx.ketua);
    expect((await invoke(r.create, { method: 'POST', body: { ...body, jenis: 'TAHUNAN_X' } })).status).toBe(400);
    const res = await invoke(r.create, { method: 'POST', body });
    expect(res.status).toBe(201);
    expect(res.json.data).toMatchObject({ timId: fx.tim.id, jenis: 'MINGGUAN', status: 'DRAFT' });
  });
});
