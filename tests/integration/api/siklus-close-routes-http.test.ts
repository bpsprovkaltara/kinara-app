/**
 * HTTP siklus penugasan: jadwal rilis, penutupan (carry-over aktivitas belum
 * selesai + laporan bulanan otomatis), dan cron auto-assess yang fail-closed.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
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
  });
  fx = await createOrgFixture(prisma, 'Siklus');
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
    expect((await invoke(r.autoAssess, { method: 'POST', path })).status).toBe(403);

    process.env.CRON_SECRET = CRON_SECRET;
    expect((await invoke(r.autoAssess, { method: 'POST', path })).status).toBe(403);
    expect((await invoke(r.autoAssess, { method: 'POST', path, headers: { 'x-cron-secret': 'salah' } })).status).toBe(403);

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
