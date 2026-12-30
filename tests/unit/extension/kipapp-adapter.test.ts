import { describe, expect, it, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createKipappAdapter } from '../../../extension/src/kipapp-adapter';
import type { KipappSession } from '../../../extension/src/kipapp-session';
import {
  proyekEntrySchema,
  rkProyekEntrySchema,
  timMatriksEntrySchema,
} from '../../../src/shared/validations/kipapp.validation';

const readFixture = (name: string) =>
  JSON.parse(readFileSync(join(process.cwd(), 'tests/fixtures/kipapp', name), 'utf-8')) as Record<
    string,
    unknown
  >[];

const timMatriksFixture = readFixture('contoh_tim2.json');
const proyekFixture = readFixture('proyek-sample.json');
const rkProyekFixture = readFixture('rk-proyek-sample.json');

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

const jwt = (claims: Record<string, unknown>) =>
  `Bearer h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

const nowSeconds = () => Math.floor(Date.now() / 1000);
const validHeader = jwt({ nip: '340000001', exp: nowSeconds() + 3600 });

function fakeSession(header: string | null = validHeader) {
  return {
    getAuthHeader: mock(async () => header),
    clear: mock(async () => {}),
  } satisfies KipappSession;
}

/** Bentuk respons mengikuti API KIPAPP yang diamati Desember 2026 (nilai rekaan). */
const TAHUN = [
  { id: 7, tahunawal: 2025, tahunakhir: null, jenis: 2 },
  { id: 8, tahunawal: 2026, tahunakhir: null, jenis: 2 },
];
const unit = (id: string, isplt = 0) => ({ id, kode: '92000', unitkerja: 'BPS Provinsi', isjpt: 0, isplt, isketuatim: 0, timkerja: [] });
const lokasi = (...unitkerja: unknown[]) => ({
  wilayah: [{ id: '6500_11', kode: '6500', wilayah: 'Kalimantan Utara', wilEntId: 'x', unitkerja }],
});
const TIM = [
  { id: '500', namatim: 'Tim Satu', leveltim: 1 },
  { id: '501', namatim: 'Tim Dua', leveltim: 2 },
];

type Routes = Record<string, (url: URL) => Response>;

function fakeKipapp(overrides: Routes = {}) {
  const routes: Routes = {
    '/api/v1/tahun': () => jsonResponse(TAHUN),
    '/api/v1/pegawai/lokasi': () => jsonResponse(lokasi(unit('100'))),
    '/api/v1/timkerja/light': () => jsonResponse(TIM),
    '/api/v1/timkerja/matriks': (url) =>
      jsonResponse([{ ...timMatriksFixture[0], timkerjaid: url.searchParams.get('timkerjaid') }]),
    '/api/v1/proyek': () => jsonResponse(proyekFixture),
    '/api/v1/rk/proyek': () => jsonResponse(rkProyekFixture),
    ...overrides,
  };
  return mock(async (...[input]: [string, RequestInit?]) => {
    const url = new URL(input);
    return routes[url.pathname]?.(url) ?? new Response('<html>', { status: 404 });
  });
}

function setup(fetchStub = fakeKipapp(), session = fakeSession()) {
  const adapter = createKipappAdapter({ fetchFn: fetchStub as unknown as typeof fetch, session });
  const calls = (path: string) =>
    fetchStub.mock.calls.map(([u]) => new URL(u)).filter((u) => u.pathname === path);
  return { adapter, calls, fetchStub, session };
}

const failure = (code: string, message?: RegExp) => ({
  ok: false,
  error: expect.objectContaining({ code, ...(message ? { message: expect.stringMatching(message) } : {}) }),
});

describe('extension KIPAPP HTTP adapter — GET_ACTIVE_PROFILE', () => {
  it('membaca NIP BPS 9 digit dari token tanpa permintaan jaringan dan tanpa membocorkan token', async () => {
    const { adapter, fetchStub } = setup();

    const result = await adapter.getActiveProfile();

    expect(result).toEqual({
      ok: true,
      data: { kipappPegawaiId: null, nip: null, nipBps: '340000001', nama: null, jabatan: null, unitKerja: null },
    });
    expect(fetchStub).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain(validHeader.slice(7));
  });

  it('memetakan NIP 18 digit ke nip', async () => {
    const { adapter } = setup(undefined, fakeSession(jwt({ nip: '199001012015011001', exp: nowSeconds() + 60 })));
    expect(await adapter.getActiveProfile()).toMatchObject({
      ok: true,
      data: { nip: '199001012015011001', nipBps: null },
    });
  });

  it.each([
    ['belum ada token', null],
    ['token kedaluwarsa', jwt({ nip: '340000001', exp: nowSeconds() - 1 })],
    ['token tanpa exp', jwt({ nip: '340000001' })],
    ['token tanpa NIP', jwt({ exp: nowSeconds() + 60 })],
    ['token tidak terurai', 'Bearer bukan-jwt'],
  ])('mengembalikan UNAUTHENTICATED_KIPAPP saat %s', async (_label, header) => {
    const { adapter } = setup(undefined, fakeSession(header));
    expect(await adapter.getActiveProfile()).toEqual(failure('UNAUTHENTICATED_KIPAPP', /muat ulang/i));
  });
});

describe('extension KIPAPP HTTP adapter — FETCH_IMPORT_SCOPE', () => {
  it('tim_matriks: mengambil tiap tim dengan leveltim-nya dan melengkapi periode serta unit kerja', async () => {
    const { adapter, calls, fetchStub } = setup();

    const result = await adapter.fetchImportScope({ scope: 'tim_matriks', tahun: 2025 });

    expect(Object.fromEntries(calls('/api/v1/pegawai/lokasi')[0].searchParams)).toEqual({
      periodeid: '7', niplama: '340000001', isjpt: '0', istimkerja: '1',
    });
    expect(calls('/api/v1/timkerja/matriks').map((u) => Object.fromEntries(u.searchParams))).toEqual([
      { periodeid: '7', wilayahid: '6500_11', unitkerjaid: '100', timkerjaid: '500', leveltim: '1' },
      { periodeid: '7', wilayahid: '6500_11', unitkerjaid: '100', timkerjaid: '501', leveltim: '2' },
    ]);
    for (const [, init] of fetchStub.mock.calls) {
      expect(init?.method).toBe('GET');
      expect(new Headers(init?.headers).get('X-Auth')).toBe(validHeader);
    }

    if (!result.ok) throw new Error(result.error.message);
    expect(result.data.externalKey).toBe('kipapp:tim_matriks:2025');
    expect(result.data.payload).toHaveLength(2);
    expect(result.data.payload[0]).toMatchObject({
      timkerjaid: '500', periodeid: '7', tahun: 2025, unitkerjaid: '100', kodewilayah: '6500',
    });
    for (const entry of result.data.payload) expect(timMatriksEntrySchema.safeParse(entry).success).toBe(true);
  });

  it.each([
    ['proyek', '/api/v1/proyek', proyekFixture, proyekEntrySchema],
    ['rk_proyek', '/api/v1/rk/proyek', rkProyekFixture, rkProyekEntrySchema],
  ] as const)('%s: impor satu tim hanya meminta tim itu dan meneruskan entri apa adanya', async (scope, path, fixture, schema) => {
    const { adapter, calls } = setup();

    const result = await adapter.fetchImportScope({ scope, tahun: 2026, timkerjaid: '501' });

    expect(calls(path).map((u) => Object.fromEntries(u.searchParams))).toEqual([
      { periodeid: '8', wilayahid: '6500_11', unitkerjaid: '100', timkerjaid: '501', leveltim: '2' },
    ]);
    expect(result).toEqual({
      ok: true,
      data: { scope, tahun: 2026, payload: fixture, externalKey: `kipapp:${scope}:2026:501` },
    });
    for (const entry of fixture) expect(schema.safeParse(entry).success).toBe(true);
  });

  it('menggagalkan seluruh scope bila satu tim gagal diambil', async () => {
    const { adapter } = setup(
      fakeKipapp({
        '/api/v1/rk/proyek': (url) =>
          url.searchParams.get('timkerjaid') === '501' ? jsonResponse({}, 503) : jsonResponse(rkProyekFixture),
      }),
    );
    expect(await adapter.fetchImportScope({ scope: 'rk_proyek', tahun: 2026 })).toEqual(failure('NETWORK_ERROR'));
  });

  it.each([
    ['401', () => jsonResponse({ error: 'x' }, 401)],
    ['403', () => jsonResponse({ error: 'x' }, 403)],
    ['halaman login', () => new Response('<html>', { headers: { 'content-type': 'text/html' } })],
  ])('menghapus token dan meminta login ulang saat KIPAPP menjawab %s', async (_label, jawaban) => {
    const { adapter, session } = setup(fakeKipapp({ '/api/v1/tahun': jawaban }));
    expect(await adapter.fetchImportScope({ scope: 'proyek', tahun: 2026 })).toEqual(failure('UNAUTHENTICATED_KIPAPP'));
    expect(session.clear).toHaveBeenCalledTimes(1);
  });

  it('tidak memanggil KIPAPP sama sekali bila token belum ada', async () => {
    const { adapter, fetchStub } = setup(undefined, fakeSession(null));
    expect(await adapter.fetchImportScope({ scope: 'proyek', tahun: 2026 })).toEqual(failure('UNAUTHENTICATED_KIPAPP'));
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('menolak tahun dan tim yang tidak ada di KIPAPP', async () => {
    const { adapter } = setup();
    expect(await adapter.fetchImportScope({ scope: 'proyek', tahun: 2031 })).toEqual(failure('INVALID_REQUEST', /2031/));
    expect(await adapter.fetchImportScope({ scope: 'proyek', tahun: 2026, timkerjaid: '999' })).toEqual(
      failure('INVALID_REQUEST', /999/),
    );
  });

  it('mengabaikan unit kerja Plt, dan menolak menebak bila unit definitif lebih dari satu', async () => {
    const withPlt = setup(fakeKipapp({ '/api/v1/pegawai/lokasi': () => jsonResponse(lokasi(unit('200', 1), unit('100'))) }));
    await withPlt.adapter.fetchImportScope({ scope: 'proyek', tahun: 2026 });
    expect(withPlt.calls('/api/v1/timkerja/light')[0].searchParams.get('unitkerjaid')).toBe('100');

    const ambiguous = setup(fakeKipapp({ '/api/v1/pegawai/lokasi': () => jsonResponse(lokasi(unit('200'), unit('100'))) }));
    expect(await ambiguous.adapter.fetchImportScope({ scope: 'proyek', tahun: 2026 })).toEqual(
      failure('INVALID_REQUEST', /unit kerja/i),
    );
  });

  it('mengembalikan INTERNAL_ERROR bila respons bukan daftar, NETWORK_ERROR bila jaringan putus', async () => {
    const badShape = setup(fakeKipapp({ '/api/v1/proyek': () => jsonResponse({ status: true }) }));
    expect(await badShape.adapter.fetchImportScope({ scope: 'proyek', tahun: 2026 })).toEqual(failure('INTERNAL_ERROR'));

    const offline = setup(mock(async () => { throw new TypeError('Failed to fetch'); }) as never);
    expect(await offline.adapter.fetchImportScope({ scope: 'proyek', tahun: 2026 })).toEqual(failure('NETWORK_ERROR'));
  });
});
