/**
 * HTTP dashboard metrics, global search, dan hierarki rencana kinerja.
 * Tanpa REDIS_URL cache-aside berjalan BYPASS: API tetap harus melayani
 * langsung dari PostgreSQL.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'bun:test';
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

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  r.metrics = (await import('@/app/api/v1/dashboard/metrics/route')).GET;
  r.search = (await import('@/app/api/v1/search/route')).GET;
  r.rencana = (await import('@/app/api/v1/rencana-kinerja/route')).GET;
  // Statistik KEPALA menghitung seluruh data; mulai dari DB kosong agar sisa file lain tidak ikut terhitung.
  await deleteAllTestData(prisma);
  fx = await createOrgFixture(prisma, 'Dash A');
  other = await createOrgFixture(prisma, 'Dash B');
  await prisma.aktivitas.update({ where: { id: fx.aktivitas.id }, data: { status: 'DONE', completedAt: new Date() } });
  await prisma.aktivitas.create({
    data: { rkAnggotaId: fx.rkAnggota.id, kegiatanId: fx.kegiatan.id, code: 'ACT-HTTP-DASH-2', name: 'Aktivitas HTTP Dash Kedua', status: 'IN_PROGRESS', dueDate: new Date('2026-12-01') },
  });
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('GET /api/v1/dashboard/metrics', () => {
  it('401 tanpa session', async () => {
    as(null);
    expect((await invoke(r.metrics)).status).toBe(401);
  });

  it('anggota melihat statistik personal dari aktivitas di RK Anggota-nya', async () => {
    as(fx.anggota);
    const res = await invoke(r.metrics);
    expect(res.status).toBe(200);
    // Tanpa REDIS_URL cache dilewati, bukan gagal.
    expect(res.headers.get('X-Cache')).toBe('BYPASS');
    const { stats, recentTasks, teams } = res.json.data;
    expect(res.json.data.heatmapData).toEqual([]);
    expect(res.json.data.overviewScores.map((s: { label: string }) => s.label))
      .toEqual(['IKI JPT Capaian', 'Proyek', 'Task']);
    expect(res.json.data.ikiJptProgress).toContainEqual(expect.objectContaining({ hasData: true, progress: 50 }));
    expect(res.json.data.leaderboard).toHaveLength(2);
    expect(res.json.data.leaderboard[1]).toMatchObject({ taskCompletion: '0/1', achievement: 0 });
    expect(stats.personalTaskTotal).toBe(2);
    expect(stats.personalTaskCount).toBe(1);
    expect(stats.personalTaskPercentage).toBe('50%');
    expect(stats.totalProyek).toBe(1);
    expect(teams.map((t: { name: string }) => t.name)).toEqual(['Tim HTTP Dash A']);
    expect(recentTasks.length).toBe(2);
  });

  it('ketua tim melihat agregat tim yang dipimpinnya', async () => {
    as(fx.ketua);
    const { stats } = (await invoke(r.metrics)).json.data;
    expect(stats.ketuaProyek).toBe(1);
    expect(stats.ketuaTask).toBe('1 / 2');
    expect(stats.ketuaTaskPercentage).toBe('50%');
    expect(stats.ketuaRkAnggota).toBe(1);
    expect(stats.ketuaAnggota).toBeGreaterThanOrEqual(1);
  });

  it('KEPALA melihat seluruh proyek; pegawai luar tim tidak melihat apa pun', async () => {
    as(fx.kepala);
    const kepala = (await invoke(r.metrics)).json.data.stats;
    expect(kepala.totalProyek).toBe(2);
    expect(kepala.totalIku).toBe(2);

    as(other.outsider);
    const outsider = (await invoke(r.metrics)).json.data;
    expect(outsider.stats.totalProyek).toBe(0);
    expect(outsider.stats.personalTaskTotal).toBe(0);
    expect(outsider.stats.avgIkuProgress).toBe('0%');
    expect(outsider.overviewScores.map((s: { hasData: boolean }) => s.hasData)).toEqual([false, false, false]);
    expect(outsider.recentTasks).toEqual([]);
  });

  it('UMUM mendapat hitungan pegawai unit', async () => {
    as(fx.umum);
    const { stats } = (await invoke(r.metrics)).json.data;
    expect(stats.unitPegawai).toBeGreaterThanOrEqual(6);
    expect(stats.totalPegawai).toBeGreaterThanOrEqual(12);
  });
});

describe('GET /api/v1/search', () => {
  it('401 tanpa session; kueri < 2 karakter mengembalikan hasil kosong', async () => {
    as(null);
    expect((await invoke(r.search, { path: '/api/v1/search?q=HTTP' })).status).toBe(401);

    as(fx.kepala);
    const short = await invoke(r.search, { path: '/api/v1/search?q=H' });
    expect(short.status).toBe(200);
    expect(short.json.data).toEqual({ proyek: [], kegiatan: [], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [], bahan: [] });
  });

  it('hasil dibatasi scope aktor dan limit', async () => {
    as(fx.anggota);
    const own = (await invoke(r.search, { path: '/api/v1/search?q=Dash' })).json.data;
    const ownText = JSON.stringify(own);
    expect(ownText).toContain('Proyek HTTP Dash A');
    expect(ownText).not.toContain('Proyek HTTP Dash B');
    expect(own.aktivitas.length).toBeGreaterThanOrEqual(1);

    as(fx.kepala);
    const all = JSON.stringify((await invoke(r.search, { path: '/api/v1/search?q=Proyek HTTP Dash&limit=50' })).json.data);
    expect(all).toContain('Proyek HTTP Dash A');
    expect(all).toContain('Proyek HTTP Dash B');

    const limited = (await invoke(r.search, { path: '/api/v1/search?q=HTTP&limit=1' })).json.data;
    for (const group of Object.values(limited) as unknown[][]) expect(group.length).toBeLessThanOrEqual(1);
    const invalidLimit = await invoke(r.search, { path: '/api/v1/search?q=HTTP&limit=abc' });
    expect(invalidLimit.status).toBe(200);
  });

  it('kegiatan dibatasi scope proyek aktor; aktivitas membawa RK Anggota-nya', async () => {
    as(fx.anggota);
    const own = (await invoke(r.search, { path: '/api/v1/search?q=Kegiatan HTTP Dash' })).json.data;
    expect(own.kegiatan.map((k: { name: string }) => k.name)).toEqual(['Kegiatan HTTP Dash A']);
    expect(own.kegiatan[0]).toEqual({ id: fx.kegiatan.id, name: 'Kegiatan HTTP Dash A', code: fx.kegiatan.code });

    const aktivitas = (await invoke(r.search, { path: '/api/v1/search?q=Aktivitas HTTP Dash A' })).json.data.aktivitas;
    expect(aktivitas).toContainEqual(expect.objectContaining({ id: fx.aktivitas.id, rkAnggotaNama: fx.rkAnggota.name, pegawaiId: null }));

    as(other.outsider);
    const outsider = (await invoke(r.search, { path: '/api/v1/search?q=Kegiatan HTTP Dash' })).json.data;
    expect(outsider.kegiatan).toEqual([]);

    as(fx.kepala);
    const all = (await invoke(r.search, { path: '/api/v1/search?q=Kegiatan HTTP Dash&limit=10' })).json.data;
    expect(all.kegiatan.map((k: { name: string }) => k.name).sort()).toEqual(['Kegiatan HTTP Dash A', 'Kegiatan HTTP Dash B']);
  });
});

describe('GET /api/v1/search — bahan', () => {
  it('bahan UNIT terlihat di unit kerjanya saja; bahan PERSONAL hanya oleh pembuatnya; yang dihapus tidak muncul', async () => {
    await prisma.bahan.createMany({
      data: [
        { unitKerjaId: fx.unitKerja.id, judul: 'Bahan HTTP Cari Unit', url: 'https://contoh.test/unit', tags: ['pedoman'], scope: 'UNIT', createdById: fx.ketua.id },
        { unitKerjaId: fx.unitKerja.id, judul: 'Bahan HTTP Cari Pribadi', tags: [], scope: 'PERSONAL', createdById: fx.anggota.id },
        { unitKerjaId: fx.unitKerja.id, judul: 'Bahan HTTP Cari Terhapus', tags: [], scope: 'UNIT', createdById: fx.ketua.id, deletedAt: new Date() },
        { unitKerjaId: other.unitKerja.id, judul: 'Bahan HTTP Cari Unit Lain', tags: [], scope: 'UNIT', createdById: other.ketua.id },
      ],
    });

    as(fx.anggota);
    const own = (await invoke(r.search, { path: '/api/v1/search?q=Bahan HTTP Cari&limit=10' })).json.data;
    expect(own.bahan.map((b: { judul: string }) => b.judul).sort()).toEqual(['Bahan HTTP Cari Pribadi', 'Bahan HTTP Cari Unit']);
    expect(own.bahan.find((b: { judul: string }) => b.judul === 'Bahan HTTP Cari Unit').url).toBe('https://contoh.test/unit');

    as(fx.ketua);
    const lain = (await invoke(r.search, { path: '/api/v1/search?q=Bahan HTTP Cari&limit=10' })).json.data;
    expect(lain.bahan.map((b: { judul: string }) => b.judul)).toEqual(['Bahan HTTP Cari Unit']);

    const byTag = (await invoke(r.search, { path: '/api/v1/search?q=PEDOMAN' })).json.data;
    expect(byTag.bahan.map((b: { judul: string }) => b.judul)).toContain('Bahan HTTP Cari Unit');
  });
});

describe('GET /api/v1/rencana-kinerja', () => {
  it('401 tanpa session, 400 tanpa periodeId, 200 dengan hierarki periode', async () => {
    as(null);
    expect((await invoke(r.rencana, { path: `/api/v1/rencana-kinerja?periodeId=${fx.periode.id}` })).status).toBe(401);

    as(fx.kepala);
    expect((await invoke(r.rencana)).status).toBe(400);

    const res = await invoke(r.rencana, { path: `/api/v1/rencana-kinerja?periodeId=${fx.periode.id}` });
    expect(res.status).toBe(200);
    expect(res.json.total).toBe(res.json.data.length);
    const text = JSON.stringify(res.json.data);
    expect(text).toContain('IKU HTTP Dash A');
    expect(text).toContain('Proyek HTTP Dash A');
    expect(text).not.toContain('IKU HTTP Dash B');
  });
});
