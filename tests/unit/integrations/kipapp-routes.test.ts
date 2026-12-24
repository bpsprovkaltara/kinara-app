import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ConflictError } from '@/application/errors/ConflictError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { resolveKipappImportAccess } from '@/application/services/kipapp/kipapp-import-scope-policy';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  importPayload: vi.fn(),
  reprocess: vi.fn(),
  findManyAnggotaTim: vi.fn(),
}));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/application/composition/kipapp', () => ({
  resolveKipappImportService: () => ({ importPayload: mocks.importPayload, reprocess: mocks.reprocess }),
  resolveKipappImportAccessForSession: (
    session: Parameters<typeof resolveKipappImportAccess>[1],
    requestedTimId?: string,
  ) =>
    resolveKipappImportAccess(
      { anggotaTim: { findMany: mocks.findManyAnggotaTim } } as never,
      session,
      requestedTimId,
    ),
}));

const admin = { user: { id: 'u1', pegawai: { id: 'peg-admin', role: 'UMUM' } } };
const kepala = { user: { id: 'u-kepala', pegawai: { id: 'peg-kepala', role: 'KEPALA' } } };
const ketuaTimA = { user: { id: 'u-ketua-a', pegawai: { id: 'peg-ketua-a', role: 'PEGAWAI' } } };
const regularEmployee = { user: { id: 'u-emp', pegawai: { id: 'peg-emp', role: 'PEGAWAI' } } };
const result = (status: string) => ({ batchId: 'b', rawPayloadId: 'r', status, counters: { inserted: 0, updated: 0, skipped: 0, failed: 0 }, errorDetails: [], reused: false, warnings: [] });
const post = (body: string) => new NextRequest('http://test', { method: 'POST', body });
const params = { params: Promise.resolve({ id: 'raw-1' }) };

describe('route impor KIPAPP', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(admin);
    mocks.findManyAnggotaTim.mockResolvedValue([]);
  });

  it('401 tanpa sesi, 403 untuk pegawai biasa atau mantan ketua tim', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.POST(post('{}'))).status).toBe(401);

    mocks.auth.mockResolvedValueOnce(regularEmployee);
    mocks.findManyAnggotaTim.mockResolvedValueOnce([]);
    expect((await route.POST(post(JSON.stringify({ scope: 'tim_matriks', payload: [{ timkerjaid: '61088' }] })))).status).toBe(403);
    expect(mocks.importPayload).not.toHaveBeenCalled();
  });

  it('envelope invalid atau body bukan JSON → 400 tanpa memanggil service', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    expect((await route.POST(post('{"scope":"rk_proyek","payload":[]}'))).status).toBe(400);
    expect((await route.POST(post('bukan-json'))).status).toBe(400);
    expect(mocks.importPayload).not.toHaveBeenCalled();
  });

  it('201 dengan success mengikuti status, termasuk ERROR pipeline (KEPALA & UMUM tetap akses penuh)', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.importPayload.mockResolvedValueOnce(result('PARTIAL'));
    const ok = await route.POST(post('{"scope":"rk_proyek","payload":[{"timkerjaid":"61088"},{"timkerjaid":"99999"}]}'));
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ success: true, data: { status: 'PARTIAL' } });
    expect(mocks.importPayload).toHaveBeenCalledWith(expect.objectContaining({
      scope: 'rk_proyek',
      source: 'manual',
      createdById: 'u1',
      payload: [{ timkerjaid: '61088' }, { timkerjaid: '99999' }],
    }));

    mocks.auth.mockResolvedValueOnce(kepala);
    mocks.importPayload.mockResolvedValueOnce(result('ERROR'));
    const failed = await route.POST(post('{"scope":"proyek","payload":[{}]}'));
    expect(failed.status).toBe(201);
    expect(await failed.json()).toMatchObject({ success: false });
  });

  it('Ketua Tim A aktif berhasil mengimpor Tim A dengan timId yang diketuainya', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.auth.mockResolvedValueOnce(ketuaTimA);
    mocks.findManyAnggotaTim.mockResolvedValueOnce([
      { timId: 'tim-a', tim: { kipappTimId: '61088' } },
    ]);
    mocks.importPayload.mockResolvedValueOnce(result('OK'));

    const res = await route.POST(
      post(
        JSON.stringify({
          scope: 'proyek',
          source: 'extension',
          timId: 'tim-a',
          payload: [{ timkerjaid: 61088, proyekid: 'p-a' }],
        }),
      ),
    );

    expect(res.status).toBe(201);
    expect(mocks.importPayload).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'proyek',
        source: 'extension',
        createdById: 'u-ketua-a',
        payload: [{ timkerjaid: 61088, proyekid: 'p-a' }],
      }),
    );
  });

  it('Ketua Tim A menyertakan timId: route meneruskan allowedKipappTimIds ke service dan mengembalikan warning dari service', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.auth.mockResolvedValueOnce(ketuaTimA);
    mocks.findManyAnggotaTim.mockResolvedValueOnce([
      { timId: 'tim-a', tim: { kipappTimId: '61088' } },
    ]);
    mocks.importPayload.mockResolvedValueOnce({
      ...result('OK'),
      warnings: ['1 entri di luar cakupan tim Anda diabaikan.'],
    });

    const res = await route.POST(
      post(
        JSON.stringify({
          scope: 'rk_proyek',
          source: 'extension',
          timId: 'tim-a',
          payload: [
            { timkerjaid: '61088', rkproyekid: 'rk-a' },
            { timkerjaid: '99999', rkproyekid: 'rk-b' },
          ],
        }),
      ),
    );

    expect(res.status).toBe(201);
    expect(mocks.importPayload).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: [
          { timkerjaid: '61088', rkproyekid: 'rk-a' },
          { timkerjaid: '99999', rkproyekid: 'rk-b' },
        ],
        allowedKipappTimIds: new Set(['61088']),
      }),
    );
    const json = await res.json();
    expect(json.data.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('1 entri di luar cakupan tim Anda diabaikan')]),
    );
  });

  it('Ketua Tim A menargetkan timId Tim B → 403 sebelum service; 0 entri terotorisasi dari service → 403', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');

    mocks.auth.mockResolvedValueOnce(ketuaTimA);
    mocks.findManyAnggotaTim.mockResolvedValueOnce([
      { timId: 'tim-a', tim: { kipappTimId: '61088' } },
    ]);
    const wrongTimIdRes = await route.POST(
      post(
        JSON.stringify({
          scope: 'tim_matriks',
          timId: 'tim-b',
          payload: [{ timkerjaid: '61088' }],
        }),
      ),
    );
    expect(wrongTimIdRes.status).toBe(403);
    expect(mocks.importPayload).not.toHaveBeenCalled();

    mocks.auth.mockResolvedValueOnce(ketuaTimA);
    mocks.findManyAnggotaTim.mockResolvedValueOnce([
      { timId: 'tim-a', tim: { kipappTimId: '61088' } },
    ]);
    mocks.importPayload.mockRejectedValueOnce(
      new AuthorizationError('Payload tidak memuat entri untuk tim yang Anda ketuai.'),
    );
    const foreignOnlyRes = await route.POST(
      post(
        JSON.stringify({
          scope: 'proyek',
          timId: 'tim-a',
          payload: [{ timkerjaid: '99999', proyekid: 'p-b' }],
        }),
      ),
    );
    expect(foreignOnlyRes.status).toBe(403);
    expect(mocks.importPayload).toHaveBeenCalledWith(
      expect.objectContaining({
        allowedKipappTimIds: new Set(['61088']),
      }),
    );
  });

  it('raw identik sedang diproses → 409', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.importPayload.mockRejectedValueOnce(new ConflictError('sedang diproses'));
    expect((await route.POST(post('{"scope":"proyek","payload":[{}]}'))).status).toBe(409);
  });
});

describe('route reprocess KIPAPP', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); });

  it('200 untuk OK/PARTIAL, 400 untuk ERROR, 409 bila sedang diproses, 403 non-admin (termasuk Ketua Tim)', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/raw-payloads/[id]/reprocess/route');
    mocks.reprocess.mockResolvedValueOnce(result('PARTIAL'));
    expect((await route.POST(post(''), params)).status).toBe(200);
    expect(mocks.reprocess).toHaveBeenCalledWith('raw-1');
    mocks.reprocess.mockResolvedValueOnce(result('ERROR'));
    expect((await route.POST(post(''), params)).status).toBe(400);
    mocks.reprocess.mockRejectedValueOnce(new ConflictError('sedang diproses'));
    expect((await route.POST(post(''), params)).status).toBe(409);
    mocks.reprocess.mockRejectedValueOnce(new NotFoundError('Raw payload not found'));
    expect((await route.POST(post(''), params)).status).toBe(404);
    mocks.auth.mockResolvedValueOnce(ketuaTimA);
    expect((await route.POST(post(''), params)).status).toBe(403);
  });
});
