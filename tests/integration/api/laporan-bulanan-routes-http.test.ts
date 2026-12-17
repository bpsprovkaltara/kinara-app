/**
 * HTTP Laporan Bulanan — generate (TIM/PEGAWAI), daftar, detail, dan hapus
 * lewat route handler dengan auth di-mock dan PostgreSQL asli.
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

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const generate = (body: unknown) => invoke(r.generate, { method: 'POST', body });

beforeAll(async () => {
  auth = mocked((await import('@/infrastructure/auth/auth')).auth);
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
    expect((await generate({})).status).toBe(401);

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
    expect((await invoke(r.list)).status).toBe(401);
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

  describe('scoping non-admin mengikuti policy detail', () => {
    type Row = { id: string; scope: string; timId: string | null; pegawaiId: string | null };
    let other: OrgFixture;
    let otherIds: string[];
    const ids = (res: { json: { data?: Row[] } }) => (res.json.data ?? []).map((l) => l.id);
    const list = async (query = '') => {
      const res = await invoke(r.list, { path: `/api/v1/laporan-bulanan?limit=100${query}` });
      expect(res.status).toBe(200);
      return res;
    };

    beforeAll(async () => {
      other = await createOrgFixture(prisma, 'Laporan Lain');
      as(other.ketua);
      const timB = await generate({ scope: 'TIM', timId: other.tim.id, tahun: 2026, bulan: 3 });
      const pegB = await generate({ scope: 'PEGAWAI', pegawaiId: other.anggota.id, tahun: 2026, bulan: 3 });
      otherIds = [timB.json.data.id, pegB.json.data.id];
    });

    it('ketua tanpa filter hanya melihat laporan timnya dan laporan anggotanya', async () => {
      as(fx.ketua);
      const res = await list();
      expect(res.json.data.length).toBeGreaterThan(0);
      for (const l of res.json.data as Row[]) {
        const visible = l.scope === 'TIM' ? l.timId === fx.tim.id : [fx.ketua.id, fx.anggota.id].includes(l.pegawaiId!);
        expect(visible, JSON.stringify(l)).toBe(true);
      }
      expect(ids(res)).not.toEqual(expect.arrayContaining([otherIds[0]]));
      expect(res.json.total).toBe(res.json.data.length);
    });

    it('filter timId/pegawaiId ke target yang tidak berhak tidak membocorkan laporan', async () => {
      as(fx.anggota);
      expect((await list(`&timId=${other.tim.id}`)).json.total).toBe(0);
      expect((await list(`&pegawaiId=${other.anggota.id}`)).json.total).toBe(0);
      // anggota biasa tidak melihat laporan TIM, termasuk timnya sendiri
      expect((await list(`&scope=TIM&timId=${fx.tim.id}`)).json.total).toBe(0);

      as(fx.ketua);
      expect((await list(`&timId=${other.tim.id}`)).json.total).toBe(0);
      expect((await list(`&pegawaiId=${other.anggota.id}`)).json.total).toBe(0);
      expect((await list(`&pegawaiId=${fx.outsider.id}`)).json.total).toBe(0);
      const anggota = await list(`&pegawaiId=${fx.anggota.id}`);
      expect(anggota.json.total).toBeGreaterThan(0);
      expect((anggota.json.data as Row[]).every((l) => l.pegawaiId === fx.anggota.id)).toBe(true);

      as(other.ketua);
      expect(ids(await list())).toEqual(expect.arrayContaining(otherIds));
    });
  });
});

describe('GET/DELETE /api/v1/laporan-bulanan/[id]', () => {
  it('detail mengikuti policy akses; hapus hanya admin atau ketua', async () => {
    as(fx.ketua);
    const timLaporan = (await generate({ scope: 'TIM', timId: fx.tim.id, tahun: 2026, bulan: 5 })).json.data;
    as(fx.anggota);
    const pegawaiLaporan = (await generate({ scope: 'PEGAWAI', pegawaiId: fx.anggota.id, tahun: 2026, bulan: 5 })).json.data;

    as(null);
    expect((await invoke(r.get, { params: { id: timLaporan.id } })).status).toBe(401);
    expect((await invoke(r.delete, { method: 'DELETE', params: { id: timLaporan.id } })).status).toBe(401);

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
