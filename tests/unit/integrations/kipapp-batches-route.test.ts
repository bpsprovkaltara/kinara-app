import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), findMany: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: { kipappImportBatch: { findMany: mocks.findMany } } }));

const get = (query = '') => new NextRequest(`http://test/api/v1/integrations/kipapp/batches${query}`);

describe('GET /api/v1/integrations/kipapp/batches', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { pegawai: { role: 'KEPALA' } } });
    mocks.findMany.mockResolvedValue([{ id: 'b1' }]);
  });

  it('401 tanpa sesi dan 403 untuk role non-admin', async () => {
    const { GET } = await import('@/app/api/v1/integrations/kipapp/batches/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(get())).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await GET(get())).status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it('tanpa filter memakai limit default 20', async () => {
    const { GET } = await import('@/app/api/v1/integrations/kipapp/batches/route');
    const res = await GET(get());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, data: [{ id: 'b1' }], total: 1 });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {}, take: 20 }));
  });

  it('meneruskan filter scope/status dan membatasi limit ke 100', async () => {
    const { GET } = await import('@/app/api/v1/integrations/kipapp/batches/route');
    await GET(get('?scope=proyek&status=PARTIAL&limit=999'));
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { scope: 'proyek', status: 'PARTIAL' }, take: 100 }));
  });

  it('menyertakan metadata raw payloads (id, processStatus, errorMessage) untuk aksi reprocess tanpa menarik JSON payload mentah', async () => {
    const { GET } = await import('@/app/api/v1/integrations/kipapp/batches/route');
    await GET(get());
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: { select: { payloads: true } },
          payloads: expect.objectContaining({
            select: expect.objectContaining({
              id: true,
              processStatus: true,
              processedAt: true,
              errorMessage: true,
              externalKey: true,
            }),
          }),
        }),
      }),
    );
  });
});
