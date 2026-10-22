/**
 * HTTP Laporan Bulanan — generate (TIM/PEGAWAI), daftar, detail, dan hapus
 * lewat route handler dengan auth di-mock dan PostgreSQL asli.
 */
import { randomUUID } from 'crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const generate = (body: unknown) => invoke(r.generate, { method: 'POST', body });

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const list = await import('@/app/api/v1/laporan-bulanan/route');
  const detail = await import('@/app/api/v1/laporan-bulanan/[id]/route');
  Object.assign(r, { list: list.GET, generate: list.POST, get: detail.GET, delete: detail.DELETE });
  fx = await createOrgFixture(prisma, 'Laporan');
  await prisma.aktivitas.update({
    where: { id: fx.aktivitas.id },
    data: { status: 'DONE', dueDate: new Date('2026-03-15'), completedAt: new Date('2026-03-14') },
  });
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('POST /api/v1/laporan-bulanan', () => {
  it('menolak tanpa session dan payload tidak valid', async () => {
    as(null);
    expect((await generate({})).status).toBe(403);

    as(fx.ketua);
    expect((await generate({ scope: 'TIM', tahun: 2026, bulan: 3 })).status).toBe(400);
    expect((await generate({ scope: 'PEGAWAI', tahun: 2026, bulan: 13, pegawaiId: fx.ketua.id })).status).toBe(400);
  });

  it('laporan TIM hanya oleh ketua tim; generate ulang memperbarui laporan yang sama', async () => {
    const body = { scope: 'TIM', timId: fx.tim.id, tahun: 2026, bulan: 3 };

    as(fx.anggota);
    expect((await generate(body)).status).toBe(403);

    as(fx.ketua);
    const first = await generate(body);
    expect(first.status).toBe(201);
    expect(first.json.data).toMatchObject({ scope: 'TIM', timId: fx.tim.id, tahun: 2026, bulan: 3 });
    expect(typeof first.json.data.totalAktivitas).toBe('number');

    const again = await generate(body);
    expect(again.status).toBe(201);
    expect(again.json.data.id).toBe(first.json.data.id);
  });

  it('laporan PEGAWAI: diri sendiri atau ketua dari pegawai tersebut; pegawai lain ditolak', async () => {
    as(fx.anggota);
    const own = await generate({ scope: 'PEGAWAI', pegawaiId: fx.anggota.id, tahun: 2026, bulan: 3 });
    expect(own.status).toBe(201);
    expect(own.json.data.pegawaiId).toBe(fx.anggota.id);

    as(fx.outsider);
    expect((await generate({ scope: 'PEGAWAI', pegawaiId: fx.anggota.id, tahun: 2026, bulan: 3 })).status).toBe(403);

    as(fx.ketua);
    expect((await generate({ scope: 'PEGAWAI', pegawaiId: fx.anggota.id, tahun: 2026, bulan: 4 })).status).toBe(201);

    as(fx.adminHr);
    expect((await generate({ scope: 'PEGAWAI', pegawaiId: fx.outsider.id, tahun: 2026, bulan: 3 })).status).toBe(201);
  });
});

describe('GET /api/v1/laporan-bulanan', () => {
  it('menolak tanpa session dan query tidak valid', async () => {
    as(null);
    expect((await invoke(r.list)).status).toBe(403);
    as(fx.ppk);
    expect((await invoke(r.list, { path: '/api/v1/laporan-bulanan?bulan=13' })).status).toBe(400);
  });

  it('pegawai non-ketua tanpa filter hanya melihat laporannya sendiri; admin melihat semua', async () => {
    as(fx.outsider);
    const own = await invoke(r.list);
    expect(own.status).toBe(200);
    expect(own.json.data.every((l: { pegawaiId: string }) => l.pegawaiId === fx.outsider.id)).toBe(true);
    expect(own.json.total).toBe(1);

    as(fx.ppk);
    const all = await invoke(r.list, { path: '/api/v1/laporan-bulanan?tahun=2026&limit=100' });
    expect(all.json.total).toBeGreaterThanOrEqual(4);
    const tim = await invoke(r.list, { path: `/api/v1/laporan-bulanan?scope=TIM&timId=${fx.tim.id}` });
    expect(tim.json.data.map((l: { timId: string }) => l.timId)).toEqual([fx.tim.id]);
  });
});

describe('GET/DELETE /api/v1/laporan-bulanan/[id]', () => {
  it('detail mengikuti policy akses; hapus hanya admin atau ketua', async () => {
    as(fx.ketua);
    const timLaporan = (await generate({ scope: 'TIM', timId: fx.tim.id, tahun: 2026, bulan: 5 })).json.data;
    as(fx.anggota);
    const pegawaiLaporan = (await generate({ scope: 'PEGAWAI', pegawaiId: fx.anggota.id, tahun: 2026, bulan: 5 })).json.data;

    as(null);
    expect((await invoke(r.get, { params: { id: timLaporan.id } })).status).toBe(403);
    expect((await invoke(r.delete, { method: 'DELETE', params: { id: timLaporan.id } })).status).toBe(403);

    as(fx.ppk);
    expect((await invoke(r.get, { params: { id: randomUUID() } })).status).toBe(404);

    // anggota bukan ketua: tidak boleh lihat laporan tim, boleh lihat miliknya
    as(fx.anggota);
    expect((await invoke(r.get, { params: { id: timLaporan.id } })).status).toBe(403);
    const ownDetail = await invoke(r.get, { params: { id: pegawaiLaporan.id } });
    expect(ownDetail.status).toBe(200);
    expect(ownDetail.json.data.id).toBe(pegawaiLaporan.id);
    // pemilik non-ketua tidak boleh menghapus
    expect((await invoke(r.delete, { method: 'DELETE', params: { id: pegawaiLaporan.id } })).status).toBe(403);

    as(fx.outsider);
    expect((await invoke(r.get, { params: { id: pegawaiLaporan.id } })).status).toBe(403);

    as(fx.ketua);
    expect((await invoke(r.get, { params: { id: timLaporan.id } })).status).toBe(200);
    expect((await invoke(r.get, { params: { id: pegawaiLaporan.id } })).status).toBe(200);
    expect((await invoke(r.delete, { method: 'DELETE', params: { id: pegawaiLaporan.id } })).status).toBe(204);

    as(fx.adminHr);
    expect((await invoke(r.delete, { method: 'DELETE', params: { id: timLaporan.id } })).status).toBe(204);
    expect((await invoke(r.get, { params: { id: timLaporan.id } })).status).toBe(404);
  });
});
