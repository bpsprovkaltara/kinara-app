/**
 * HTTP Sinkron SKP (spec #223): saklar peluncuran, pemilik dari sesi, penolakan NIP orang lain,
 * arsip dan pemulihan baris, jaminan bahwa tabel organisasi tidak tersentuh, serta siapa yang
 * boleh membaca SKP pegawai lain.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

const prisma = new PrismaClient();
const auth = (await import('@/infrastructure/auth/auth')).auth as unknown as ReturnType<typeof vi.fn>;
const { GET, POST } = await import('@/app/api/v1/integrations/kipapp/skp/route');
const { GET: GET_PEGAWAI } = await import('@/app/api/v1/pegawai/[id]/skp/route');
const { POST: IMPOR } = await import('@/app/api/v1/integrations/kipapp/import/route');

const originalSwitch = process.env.KIPAPP_SKP_SYNC;
let fx: OrgFixture;
let pegawai: Actor;
let lain: Actor;
let auditor: Actor;

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const iki = (ikiId: string, teks = `IKI ${ikiId}`) => ({ ikiId, teks });
const rk = (rkId: string, extra: Record<string, unknown> = {}) => ({
  rkId, jenis: 'UTAMA', nama: `RK ${rkId}`, rkAtasan: null, kipappTimId: null, namaTim: null, jumlahCapaian: null, jumlahBuktiDukung: 0,
  nip: pegawai.nip, nipBps: null, iki: [] as unknown[], ...extra,
});
const skp = (skpId: string, triwulan: number, rows: unknown[], extra: Record<string, unknown> = {}) => ({
  skpId, triwulan, status: 'Sedang dibuat', pelaksanaanDikirim: [] as string[], nip: pegawai.nip, nipBps: null, rk: rows, ...extra,
});
const sync = (rows: unknown[], tahun = 2026) => invoke(POST, { method: 'POST', body: { tahun, skp: rows } });
const list = (tahun: number | string = 2026) => invoke(GET, { path: `/api/v1/integrations/kipapp/skp?tahun=${tahun}` });
const lihat = (id: string, tahun: number | string = 2026) =>
  invoke(GET_PEGAWAI, { path: `/api/v1/pegawai/${id}/skp?tahun=${tahun}`, params: { id } });
const ringkas = (data: Array<{ triwulan: number; rk: Array<{ nama: string; iki: Array<{ teks: string }> }> }>) =>
  data.map((item) => [item.triwulan, item.rk.map((row) => [row.nama, row.iki.map((i) => i.teks)])]);

describe('/api/v1/integrations/kipapp/skp', () => {
  beforeAll(async () => {
    fx = await createOrgFixture(prisma);
    pegawai = fx.outsider;
    lain = fx.anggota;
    auditor = await createActor(prisma, fx.unitKerja, 'AUDITOR');
  });
  beforeEach(() => {
    process.env.KIPAPP_SKP_SYNC = 'all';
    as(pegawai);
  });
  afterEach(async () => {
    await prisma.skpPegawai.deleteMany();
  });
  afterAll(async () => {
    if (originalSwitch === undefined) delete process.env.KIPAPP_SKP_SYNC;
    else process.env.KIPAPP_SKP_SYNC = originalSwitch;
    await deleteAllTestData(prisma);
    await prisma.$disconnect();
  });

  it('pegawai biasa bisa Sinkron SKP dan membacanya kembali, tetapi tetap ditolak di Impor', async () => {
    const res = await sync([
      skp('1004', 4, [rk('22', { jenis: 'TAMBAHAN' }), rk('21', { namaTim: 'Tim Dua', rkAtasan: 'RK atasan', jumlahCapaian: 0, iki: [iki('31')] })]),
      skp('1001', 1, []),
    ]);
    expect(res.status).toBe(200);
    expect(ringkas(res.json.data)).toEqual([[1, []], [4, [['RK 21', ['IKI 31']], ['RK 22', []]]]]);
    expect(res.json.data[1].rk[0]).toMatchObject({ jenis: 'UTAMA', namaTim: 'Tim Dua', rkAtasan: 'RK atasan', jumlahCapaian: 0 });
    expect(res.json.data[1].rk[1].jumlahCapaian).toBeNull();
    expect(Date.parse(res.json.data[0].syncedAt)).toBeGreaterThan(0);
    expect((await list()).json.data).toEqual(res.json.data);
    expect((await list(2025)).json.data).toEqual([]);

    const impor = await invoke(IMPOR, { method: 'POST', body: { scope: 'tim_matriks', payload: [{}] } });
    expect(impor.status).toBe(403);
  });

  it('401 tanpa sesi, 403 untuk auditor, 400 untuk isi yang salah', async () => {
    expect((await sync([skp('1', 5, [])])).status).toBe(400);
    expect((await sync([skp('1', 1, [rk('2', { jenis: 'LAIN' })])])).status).toBe(400);
    expect((await list('abc')).status).toBe(400);
    as(auditor);
    expect((await sync([])).status).toBe(403);
    as(null);
    expect((await sync([])).status).toBe(401);
    expect((await list()).status).toBe(401);
    expect(await prisma.skpPegawai.count()).toBe(0);
  });

  it('saklar ditegakkan server: mati secara bawaan, dan daftar uji coba hanya membuka NIP di dalamnya', async () => {
    delete process.env.KIPAPP_SKP_SYNC;
    expect((await sync([skp('1', 1, [])])).status).toBe(403);
    expect((await list()).status).toBe(403);

    process.env.KIPAPP_SKP_SYNC = pegawai.nip;
    expect((await sync([skp('1', 1, [])])).status).toBe(200);
    as(fx.kepala);
    expect((await list()).status).toBe(403);
  });

  it('menolak seluruh payload bila satu baris memuat NIP orang lain atau tanpa NIP', async () => {
    const bad = [
      skp('1', 1, [], { nip: lain.nip }),
      skp('1', 1, [rk('2', { nip: lain.nip })]),
      skp('1', 1, [rk('2', { nip: null })]),
    ];
    for (const row of bad) {
      const res = await sync([skp('9', 2, [rk('8')]), row]);
      expect(res.status).toBe(403);
      expect(res.json.error).toMatch(/bukan milik Anda/);
    }
    expect(await prisma.skpPegawai.count()).toBe(0);
  });

  it('NIP 9 digit juga harus cocok bila Kinara menyimpannya', async () => {
    await prisma.pegawai.update({ where: { id: pegawai.id }, data: { nipBps: '340000001' } });
    expect((await sync([skp('1', 1, [], { nip: null, nipBps: '340000001' })])).status).toBe(200);
    expect((await sync([skp('1', 1, [], { nipBps: '340000002' })])).status).toBe(403);
  });

  it('pemilik diambil dari sesi; ID KIPAPP yang sama milik pegawai lain tidak saling menimpa', async () => {
    await sync([skp('1', 1, [rk('2')])]);
    as(lain);
    const res = await invoke(POST, {
      method: 'POST',
      body: { tahun: 2026, pegawaiId: pegawai.id, skp: [skp('1', 3, [rk('2', { nip: lain.nip, nama: 'RK lain' })], { nip: lain.nip })] },
    });
    expect(ringkas(res.json.data)).toEqual([[3, [['RK lain', []]]]]);
    as(pegawai);
    expect(ringkas((await list()).json.data)).toEqual([[1, [['RK 2', []]]]]);
  });

  it('baris yang hilang diarsipkan dan dipulihkan dengan ID Kinara yang sama; tahun lain tidak ikut', async () => {
    await sync([skp('7', 4, [])], 2025);
    const awal = await sync([skp('1', 1, [rk('2', { iki: [iki('3'), iki('4')] }), rk('5')]), skp('6', 2, [])]);
    const idRk = awal.json.data[0].rk[0].id;

    const kurang = await sync([skp('1', 1, [rk('2', { nama: 'RK baru', iki: [iki('4')] })])]);
    expect(ringkas(kurang.json.data)).toEqual([[1, [['RK baru', ['IKI 4']]]]]);
    expect(await prisma.skpPegawai.count({ where: { deletedAt: { not: null } } })).toBe(1);
    expect(await prisma.rkSkp.count({ where: { deletedAt: { not: null } } })).toBe(1);
    expect(await prisma.ikiSkp.count({ where: { deletedAt: { not: null } } })).toBe(1);

    expect((await sync([])).json.data).toEqual([]);
    const pulih = await sync([skp('1', 1, [rk('2', { iki: [iki('3')] })])]);
    expect(pulih.json.data[0].rk[0]).toMatchObject({ id: idRk, nama: 'RK 2', iki: [{ teks: 'IKI 3' }] });
    expect((await list(2025)).json.data).toHaveLength(1);
  });

  it('SKP pegawai hanya terbuka untuk Kepala, Bagian Umum, dan Super Admin', async () => {
    await sync([skp('1', 1, [rk('2', { jenis: 'TAMBAHAN', nama: 'RK Tambahan pegawai' })])]);
    const superAdmin = await createActor(prisma, fx.unitKerja, 'SUPER_ADMIN');
    for (const actor of [fx.kepala, fx.umum, superAdmin]) {
      as(actor);
      const res = await lihat(pegawai.id);
      expect(res.status).toBe(200);
      expect(ringkas(res.json.data)).toEqual([[1, [['RK Tambahan pegawai', []]]]]);
    }
    for (const actor of [fx.ketua, fx.anggota, auditor, pegawai]) {
      as(actor);
      const res = await lihat(pegawai.id);
      expect(res.status).toBe(403);
      expect(res.json.data).toBeUndefined();
    }
    as(null);
    expect((await lihat(pegawai.id)).status).toBe(401);
    as(fx.kepala);
    expect((await lihat(pegawai.id, 'abc')).status).toBe(400);
    expect((await lihat('tidak-ada')).status).toBe(404);
  });

  it('saat uji coba, yang diperiksa adalah NIP pemilik SKP, bukan NIP Kepala yang melihat', async () => {
    await sync([skp('1', 1, [])]);
    as(fx.kepala);
    process.env.KIPAPP_SKP_SYNC = pegawai.nip;
    expect((await lihat(pegawai.id)).status).toBe(200);
    process.env.KIPAPP_SKP_SYNC = fx.kepala.nip;
    expect((await lihat(pegawai.id)).status).toBe(403);
    process.env.KIPAPP_SKP_SYNC = 'off';
    expect((await lihat(pegawai.id)).status).toBe(403);
  });

  it('dua sinkron bersamaan tidak gagal dan tidak menggandakan baris', async () => {
    const rows = [skp('1', 1, [rk('2', { iki: [iki('3')] })])];
    const hasil = await Promise.all([sync(rows), sync(rows), sync(rows)]);
    expect(hasil.map((res) => res.status)).toEqual([200, 200, 200]);
    expect([await prisma.skpPegawai.count(), await prisma.rkSkp.count(), await prisma.ikiSkp.count()]).toEqual([1, 1, 1]);
  });

  it('tidak mengubah tim, keanggotaan, proyek, RK tim, pegawai, atau unit kerja', async () => {
    const snapshot = async () =>
      JSON.stringify(
        await Promise.all([
          prisma.tim.findMany({ orderBy: { id: 'asc' } }),
          prisma.anggotaTim.findMany({ orderBy: { id: 'asc' } }),
          prisma.proyek.findMany({ orderBy: { id: 'asc' } }),
          prisma.rKAnggota.findMany({ orderBy: { id: 'asc' } }),
          prisma.pegawai.findMany({ orderBy: { id: 'asc' } }),
          prisma.unitKerja.findMany({ orderBy: { id: 'asc' } }),
        ]),
      );
    const before = await snapshot();
    expect((await sync([skp('1', 1, [rk('2', { kipappTimId: '501', namaTim: 'Tim karangan' })])])).status).toBe(200);
    expect(await snapshot()).toBe(before);
  });
});
