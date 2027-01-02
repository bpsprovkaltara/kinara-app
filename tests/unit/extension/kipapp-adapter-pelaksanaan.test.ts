import { describe, expect, it, mock } from 'bun:test';
import type { SavePelaksanaanPayload } from '@/shared/kipapp-bridge/protocol';
import { createKipappAdapter, type KipappAdapter } from '../../../extension/src/kipapp-adapter';
import { createExtensionMessageHandler } from '../../../extension/src/message-handler';

const NIP = '340000001';
const authHeader = `Bearer h.${Buffer.from(
  JSON.stringify({ nip: NIP, exp: Math.floor(Date.now() / 1000) + 3600 }),
).toString('base64url')}.s`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const SAVED = { status: true, message: 'Successfully create/edit data' };

type Row = Record<string, unknown>;
const kegiatan = (id: string, overrides: Row = {}): Row => ({
  kegiatanperhariid: id, rkid: '2001', kegiatan: 'Mengolah data', tanggal: '2026-12-01', tanggalselesai: '2026-12-05',
  jammulai: null, jamselesai: null, butirid: null, parentid: null, progres: 100, capaian: 'x', datadukung: '', iscapaianskp: 0, tanggalkirim: null,
  ...overrides,
});

/** KIPAPP tiruan yang menyimpan data, dengan bentuk permintaan dan jawaban hasil pengamatan KIPAPP 2.0.4. */
function fakeKipapp({
  rows = [] as Row[],
  skpStatus = 'Sedang dibuat',
  onWrite = undefined as ((key: string, init: RequestInit) => Response | Promise<Response> | undefined) | undefined,
} = {}) {
  const state = {
    rows: [...rows],
    rk: [{ rkid: '2001', rencanakinerja: 'RK Utama', jeniskinerja: 1, niplama: NIP }] as Row[],
    iki: [] as Row[],
  };
  const owner = { niplama: NIP };
  let nextId = 900;
  const add = (body: Row) =>
    state.rows.push(kegiatan(String(nextId++), { ...body, kegiatanperhariid: String(nextId) }));
  const fetchFn = mock(async (input: string, init: RequestInit = {}) => {
    const path = new URL(input).pathname;
    const key = `${init.method} ${path}`;
    if (init.method !== 'GET') {
      const custom = await onWrite?.(key, init);
      if (custom) return custom;
      const text = String(init.body);
      if (key === 'POST /api/v1/kegiatan') add(JSON.parse(text));
      if (key === 'PUT /api/v1/kegiatan') {
        const body = JSON.parse(text) as Row;
        state.rows = state.rows.map((row) => (row.kegiatanperhariid === body.id ? { ...row, ...body } : row));
      }
      const form = new URLSearchParams(text.startsWith('"') ? JSON.parse(text) : text);
      if (key === 'DELETE /api/v1/kegiatan') {
        state.rows = state.rows.filter((row) => row.kegiatanperhariid !== form.get('id'));
      }
      if (key === 'POST /api/v1/skp/rk') {
        state.rk.push({ rkid: '2999', rencanakinerja: form.get('rencanakinerja'), jeniskinerja: 2, ...owner });
      }
      if (key === 'POST /api/v1/skp/iki') {
        state.iki.push({ ikiid: '3999', rkid: form.get('rkid'), iki: form.get('iki') });
      }
      return json(SAVED);
    }
    const routes: Record<string, unknown> = {
      '/api/v1/tahun': [{ id: 8, tahunawal: 2026 }],
      '/api/v1/pegawai/lokasi': { wilayah: [{ id: '65', unitkerja: [{ id: '100', timkerja: [{ id: '501' }] }] }] },
      '/api/v1/timkerja/light': [{ id: '501', leveltim: 2 }],
      '/api/v1/timkerja/matriks': [{ anggota: [{ pegawaiid: '9001', ...owner }] }],
      '/api/v1/skp': [{ id: '1004', statusskp: skpStatus, ...owner }, { id: '7777', statusskp: 'Sedang dibuat', niplama: '340000002' }],
      '/api/v1/skp/rk': state.rk,
      '/api/v1/skp/iki': state.iki,
      '/api/v1/kegiatan': state.rows,
    };
    return path in routes ? json(routes[path]) : new Response('<html>', { status: 404 });
  });
  const session = { getAuthHeader: async () => authHeader, clear: mock(async () => {}) };
  const adapter = createKipappAdapter({ fetchFn: fetchFn as unknown as typeof fetch, session });
  const writes = () => fetchFn.mock.calls.filter(([, init]) => init?.method !== 'GET');
  return { adapter, state, writes, add, session, fetchFn };
}

const payload: SavePelaksanaanPayload = {
  tahun: 2026, skpId: '1004', rkId: '2001', kegiatan: 'Rapat evaluasi', tanggal: '2026-12-10', tanggalSelesai: '2026-12-11',
  progres: 100, capaian: 'Notula rapat', dataDukung: 'https://drive.google.com/a', masukCapaianSkp: true, externalId: null,
};
const failure = (code: string) => ({ ok: false, error: expect.objectContaining({ code }) });

describe('adapter KIPAPP: simpan Pelaksanaan', () => {
  it('membuat lewat POST JSON dengan X-Auth, lalu mengambil ID dari satu baris baru yang isinya sama', async () => {
    const { adapter, writes } = fakeKipapp({ rows: [kegiatan('1')] });
    expect(await adapter.savePelaksanaan(payload)).toEqual({ ok: true, data: { externalId: '901', operation: 'create' } });

    const [[url, init]] = writes();
    expect(url).toBe('https://kipapp.bps.go.id/api/v1/kegiatan');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json', 'X-Auth': authHeader });
    expect(JSON.parse(String(init?.body))).toEqual({
      skpid: '1004', rkid: '2001', kegiatan: 'Rapat evaluasi', tanggal: '2026-12-10', tanggalselesai: '2026-12-11',
      progres: 100, capaian: 'Notula rapat', datadukung: 'https://drive.google.com/a', iscapaianskp: 1,
    });
  });

  it('mengubah lewat PUT dengan id, dan mempertahankan jam yang diisi pegawai di KIPAPP', async () => {
    const { adapter, writes } = fakeKipapp({ rows: [kegiatan('15', { jammulai: '08:00', jamselesai: '16:00' })] });
    expect(await adapter.savePelaksanaan({ ...payload, externalId: '15' })).toEqual({
      ok: true, data: { externalId: '15', operation: 'update' },
    });
    expect(writes()).toHaveLength(1);
    expect(writes()[0][1]?.method).toBe('PUT');
    expect(JSON.parse(String(writes()[0][1]?.body))).toMatchObject({
      id: '15', kegiatan: 'Rapat evaluasi', jammulai: '08:00', jamselesai: '16:00',
    });
  });

  it('gagal bersih bila KIPAPP menjawab status: false walaupun HTTP 200', async () => {
    const { adapter } = fakeKipapp({ onWrite: () => json({ status: false, message: 'Tanggal di luar periode' }) });
    expect(await adapter.savePelaksanaan(payload)).toEqual({
      ok: false, error: { code: 'INVALID_REQUEST', message: 'Pelaksanaan ditolak KIPAPP: Tanggal di luar periode' },
    });
  });

  it('sesi yang ditolak adalah gagal bersih dan token dilupakan', async () => {
    const { adapter, session } = fakeKipapp({ onWrite: () => json({}, 401) });
    expect(await adapter.savePelaksanaan(payload)).toEqual(failure('UNAUTHENTICATED_KIPAPP'));
    expect(session.clear).toHaveBeenCalled();
  });

  it('jaringan putus sesudah KIPAPP menyimpan tetap dikenali lewat pembacaan ulang', async () => {
    const kipapp = fakeKipapp({
      onWrite: (_key, init) => {
        kipapp.add(JSON.parse(String(init.body)));
        throw new TypeError('Failed to fetch');
      },
    });
    expect(await kipapp.adapter.savePelaksanaan(payload)).toMatchObject({ ok: true, data: { operation: 'create' } });
  });

  it.each([
    ['tidak ada baris baru', () => json(SAVED)],
    ['server galat', () => json({}, 502)],
    ['jaringan putus', () => { throw new TypeError('Failed to fetch'); }],
  ])('hasilnya belum pasti, bukan gagal, bila %s', async (_label, onWrite) => {
    const { adapter, writes } = fakeKipapp({ onWrite });
    expect(await adapter.savePelaksanaan(payload)).toEqual(failure('UNKNOWN_OUTCOME'));
    expect(writes()).toHaveLength(1);
  });

  it('hasilnya belum pasti bila lebih dari satu baris baru atau isinya berbeda', async () => {
    const dua = fakeKipapp({
      onWrite: (_key, init) => { dua.add(JSON.parse(String(init.body))); return undefined; },
    });
    expect(await dua.adapter.savePelaksanaan(payload)).toEqual(failure('UNKNOWN_OUTCOME'));

    const lain = fakeKipapp({
      onWrite: () => { lain.add({ kegiatan: 'Ditulis di tab lain' }); return json(SAVED); },
    });
    expect(await lain.adapter.savePelaksanaan(payload)).toEqual(failure('UNKNOWN_OUTCOME'));
  });

  it.each([
    ['SKP sudah dinilai', { skpStatus: 'Dinilai' }, {}, 'LOCKED'],
    ['Pelaksanaan sudah dikirim untuk dinilai', { rows: [kegiatan('15', { tanggalkirim: '2026-12-30' })] }, { externalId: '15' }, 'LOCKED'],
    ['Pelaksanaan sudah hilang', {}, { externalId: '15' }, 'NOT_FOUND'],
    ['SKP milik orang lain', {}, { skpId: '7777' }, 'NOT_FOUND'],
  ])('tidak menulis apa pun bila %s', async (_label, kipappOptions, change, code) => {
    const { adapter, writes } = fakeKipapp(kipappOptions);
    expect(await adapter.savePelaksanaan({ ...payload, ...change })).toEqual(failure(code));
    expect(writes()).toHaveLength(0);
  });
});

describe('adapter KIPAPP: daftar dan hapus Pelaksanaan', () => {
  it('daftar memuat status SKP dan penanda sudah dikirim', async () => {
    const { adapter } = fakeKipapp({ rows: [kegiatan('1'), kegiatan('2', { tanggalkirim: '2026-12-30' })], skpStatus: 'Dinilai' });
    expect(await adapter.listPelaksanaan({ tahun: 2026, skpId: '1004' })).toEqual({
      ok: true,
      data: {
        status: 'Dinilai', bisaDiubah: false,
        pelaksanaan: [
          { id: '1', rkId: '2001', kegiatan: 'Mengolah data', tanggal: '2026-12-01', tanggalSelesai: '2026-12-05', sudahDikirim: false },
          { id: '2', rkId: '2001', kegiatan: 'Mengolah data', tanggal: '2026-12-01', tanggalSelesai: '2026-12-05', sudahDikirim: true },
        ],
      },
    });
  });

  const ref = { tahun: 2026, skpId: '1004', externalId: '15' };

  it('menghapus hanya ID yang diminta dan memastikannya lewat pembacaan ulang', async () => {
    const { adapter, state, writes } = fakeKipapp({ rows: [kegiatan('15'), kegiatan('16')] });
    expect(await adapter.deletePelaksanaan(ref)).toEqual({ ok: true, data: null });
    expect(state.rows.map((row) => row.kegiatanperhariid)).toEqual(['16']);
    expect(writes()).toHaveLength(1);
    expect(writes()[0][1]?.headers).toMatchObject({ 'Content-Type': 'application/x-www-form-urlencoded' });
  });

  it('mencoba bentuk tanpa tanda kutip bila bentuk pertama tidak menghapus', async () => {
    const { adapter, writes } = fakeKipapp({
      rows: [kegiatan('15')],
      onWrite: (_key, init) => (String(init.body).startsWith('"') ? json(SAVED) : undefined),
    });
    expect(await adapter.deletePelaksanaan(ref)).toEqual({ ok: true, data: null });
    expect(writes().map(([, init]) => init?.body)).toEqual(['"id=15"', 'id=15']);
  });

  it('gagal bila baris tetap ada, dan menolak yang sudah dikirim untuk dinilai', async () => {
    const bandel = fakeKipapp({ rows: [kegiatan('15')], onWrite: () => json(SAVED) });
    expect(await bandel.adapter.deletePelaksanaan(ref)).toEqual(failure('INTERNAL_ERROR'));

    const terkirim = fakeKipapp({ rows: [kegiatan('15', { tanggalkirim: '2026-12-30' })] });
    expect(await terkirim.adapter.deletePelaksanaan(ref)).toEqual(failure('LOCKED'));
    expect(terkirim.writes()).toHaveLength(0);
  });
});

describe('adapter KIPAPP: RK Tambahan dan IKI', () => {
  const ref = { tahun: 2026, skpId: '1004' };

  it('membuat RK Tambahan dengan form berkutip seperti halaman KIPAPP', async () => {
    const { adapter, writes } = fakeKipapp();
    expect(await adapter.createRkTambahan({ ...ref, nama: 'Membantu pelatihan & rapat' })).toEqual({ ok: true, data: null });
    expect(writes()[0][1]?.body).toBe('"skpid=1004&jenis=2&rencanakinerja=Membantu%20pelatihan%20%26%20rapat&isselesai=0"');
  });

  it('membuat IKI hanya pada RK yang ada di SKP sendiri', async () => {
    const { adapter, writes } = fakeKipapp();
    expect(await adapter.createIki({ ...ref, rkId: '2001', teks: 'Laporan 1 dokumen' })).toEqual({ ok: true, data: null });
    expect(writes()[0][1]?.body).toBe('"rkid=2001&iki=Laporan%201%20dokumen"');
    expect(await adapter.createIki({ ...ref, rkId: '5555', teks: 'Lain' })).toEqual(failure('NOT_FOUND'));
    expect(writes()).toHaveLength(1);
  });

  it('menolak nama yang sudah ada dan SKP yang terkunci tanpa menulis', async () => {
    const { adapter, writes } = fakeKipapp();
    expect(await adapter.createRkTambahan({ ...ref, nama: ' rk  utama ' })).toEqual(failure('INVALID_REQUEST'));
    expect(writes()).toHaveLength(0);
    const terkunci = fakeKipapp({ skpStatus: 'Ditetapkan' });
    expect(await terkunci.adapter.createIki({ ...ref, rkId: '2001', teks: 'Lain' })).toEqual(failure('LOCKED'));
    expect(terkunci.writes()).toHaveLength(0);
  });

  it('hasilnya belum pasti bila RK baru tidak muncul di daftar', async () => {
    const { adapter } = fakeKipapp({ onWrite: () => json(SAVED) });
    expect(await adapter.createRkTambahan({ ...ref, nama: 'RK baru' })).toEqual(failure('UNKNOWN_OUTCOME'));
  });
});

describe('message handler: perintah tulis', () => {
  const adapter = {
    savePelaksanaan: mock(async () => ({ ok: true, data: { externalId: '1', operation: 'create' } })),
    deletePelaksanaan: mock(async () => ({ ok: true, data: null })),
  };
  const handle = createExtensionMessageHandler({
    version: '0.3.0', protocolVersion: 2, capabilities: ['PING', 'SAVE_PELAKSANAAN', 'DELETE_PELAKSANAAN'],
    allowedOrigins: ['http://localhost:3000'], kipappAdapter: adapter as unknown as KipappAdapter,
  });
  const sender = { origin: 'http://localhost:3000' };

  it('meneruskan isian lengkap dan menolak isian yang tidak lengkap', async () => {
    for (const bad of [{ skpId: '' }, { capaian: ' ' }, { progres: 101 }, { tanggal: '2026-12-31' }, { externalId: 15 }, { masukCapaianSkp: 1 }]) {
      expect(await handle({ type: 'SAVE_PELAKSANAAN', payload: { ...payload, ...bad } }, sender)).toEqual(failure('INVALID_REQUEST'));
    }
    expect(await handle({ type: 'DELETE_PELAKSANAAN', payload: { tahun: 2026, skpId: '1004' } }, sender)).toEqual(failure('INVALID_REQUEST'));
    expect(adapter.savePelaksanaan).not.toHaveBeenCalled();
    expect(adapter.deletePelaksanaan).not.toHaveBeenCalled();

    expect(await handle({ type: 'SAVE_PELAKSANAAN', payload: { ...payload, lain: 'dibuang' } }, sender)).toMatchObject({ ok: true });
    expect(adapter.savePelaksanaan).toHaveBeenCalledWith(payload);
  });
});
