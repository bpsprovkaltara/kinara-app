import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ConflictError } from '@/application/errors/ConflictError';
import { NotFoundError } from '@/application/errors/NotFoundError';

const mocks = hoisted(() => ({ auth: vi.fn(), importPayload: vi.fn(), reprocess: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/application/composition/kipapp', () => ({
  resolveKipappImportService: () => ({ importPayload: mocks.importPayload, reprocess: mocks.reprocess }),
}));

const admin = { user: { id: 'u1', pegawai: { role: 'ADMIN_HR' } } };
const result = (status: string) => ({ batchId: 'b', rawPayloadId: 'r', status, counters: { inserted: 0, updated: 0, skipped: 0, failed: 0 }, errorDetails: [], reused: false, warnings: [] });
const post = (body: string) => new NextRequest('http://test', { method: 'POST', body });
const params = { params: Promise.resolve({ id: 'raw-1' }) };

describe('route impor KIPAPP', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); });

  it('401 tanpa sesi, 403 untuk role non-admin', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.POST(post('{}'))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await route.POST(post('{}'))).status).toBe(403);
  });

  it('envelope invalid atau body bukan JSON → 400 tanpa memanggil service', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    expect((await route.POST(post('{"scope":"rk_proyek","payload":[]}'))).status).toBe(400);
    expect((await route.POST(post('bukan-json'))).status).toBe(400);
    expect(mocks.importPayload).not.toHaveBeenCalled();
  });

  it('201 dengan success mengikuti status, termasuk ERROR pipeline', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.importPayload.mockResolvedValueOnce(result('PARTIAL'));
    const ok = await route.POST(post('{"scope":"rk_proyek","payload":[{}]}'));
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ success: true, data: { status: 'PARTIAL' } });
    expect(mocks.importPayload).toHaveBeenCalledWith(expect.objectContaining({ scope: 'rk_proyek', source: 'manual', createdById: 'u1' }));

    mocks.importPayload.mockResolvedValueOnce(result('ERROR'));
    const failed = await route.POST(post('{"scope":"proyek","payload":[{}]}'));
    expect(failed.status).toBe(201);
    expect(await failed.json()).toMatchObject({ success: false });
  });

  it('raw identik sedang diproses → 409', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/import/route');
    mocks.importPayload.mockRejectedValueOnce(new ConflictError('sedang diproses'));
    expect((await route.POST(post('{"scope":"proyek","payload":[{}]}'))).status).toBe(409);
  });
});

describe('route reprocess KIPAPP', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); });

  it('200 untuk OK/PARTIAL, 400 untuk ERROR, 409 bila sedang diproses, 403 non-admin', async () => {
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
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await route.POST(post(''), params)).status).toBe(403);
  });
});
