import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { err, ok } from '@/shared-kernel/result';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  prepare: vi.fn(),
  recordReceipt: vi.fn(),
}));

vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/application/composition/kipapp', () => ({
  resolveKipappKirimService: () => ({
    prepare: mocks.prepare,
    recordReceipt: mocks.recordReceipt,
  }),
}));

const pegawaiSession = { user: { id: 'u-1', pegawai: { id: 'peg-1', role: 'PEGAWAI' } } };
const auditorSession = { user: { id: 'u-2', pegawai: { id: 'peg-aud', role: 'AUDITOR' } } };
const post = (url: string, body: string) =>
  new NextRequest(url, { method: 'POST', body });

describe('route /api/v1/integrations/kipapp/kirim/prepare', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(pegawaiSession);
  });

  it('401 tanpa sesi, 403 untuk AUDITOR, 400 body invalid', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/kirim/prepare/route');

    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.POST(post('http://test/prepare', '{}'))).status).toBe(401);

    mocks.auth.mockResolvedValueOnce(auditorSession);
    expect((await route.POST(post('http://test/prepare', '{"aktivitasId":"akt-1"}'))).status).toBe(403);

    expect((await route.POST(post('http://test/prepare', 'bukan-json'))).status).toBe(400);
    expect((await route.POST(post('http://test/prepare', '{"aktivitasId":""}'))).status).toBe(400);
    expect(mocks.prepare).not.toHaveBeenCalled();
  });

  it('200 mengembalikan rencana segmen dan meneruskan error domain 403/404/400', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/kirim/prepare/route');

    mocks.prepare.mockResolvedValueOnce(
      ok({
        aktivitasId: 'akt-1',
        kipappRkId: 'rk-55',
        status: 'belum_dikirim',
        hasLocalOnlyEvidence: false,
        buktiDukungUrl: 'https://drive.google.com/file/d/1',
        segments: [],
      }),
    );

    const okRes = await route.POST(post('http://test/prepare', '{"aktivitasId":"akt-1"}'));
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toMatchObject({
      success: true,
      data: { aktivitasId: 'akt-1', kipappRkId: 'rk-55' },
    });
    expect(mocks.prepare).toHaveBeenCalledWith({ aktivitasId: 'akt-1', pegawaiId: 'peg-1' });

    mocks.prepare.mockResolvedValueOnce(err(new AuthorizationError('Bukan milik Anda')));
    expect((await route.POST(post('http://test/prepare', '{"aktivitasId":"akt-1"}'))).status).toBe(403);

    mocks.prepare.mockResolvedValueOnce(err(new NotFoundError('Aktivitas tidak ditemukan')));
    expect((await route.POST(post('http://test/prepare', '{"aktivitasId":"akt-1"}'))).status).toBe(404);

    mocks.prepare.mockResolvedValueOnce(err(new ValidationError('Aktivitas belum DONE')));
    expect((await route.POST(post('http://test/prepare', '{"aktivitasId":"akt-1"}'))).status).toBe(400);
  });
});

describe('route /api/v1/integrations/kipapp/kirim/receipt', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(pegawaiSession);
  });

  it('401 tanpa sesi, 403 untuk AUDITOR, 400 bila success=true tanpa externalId', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/kirim/receipt/route');

    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.POST(post('http://test/receipt', '{}'))).status).toBe(401);

    mocks.auth.mockResolvedValueOnce(auditorSession);
    expect((await route.POST(post('http://test/receipt', '{}'))).status).toBe(403);

    const invalidRes = await route.POST(
      post(
        'http://test/receipt',
        JSON.stringify({
          aktivitasId: 'akt-1',
          segmentStart: '2026-03-25',
          segmentEnd: '2026-03-31',
          payloadHash: 'abc123',
          success: true,
        }),
      ),
    );
    expect(invalidRes.status).toBe(400);
    expect(mocks.recordReceipt).not.toHaveBeenCalled();
  });

  it('200 mencatat hasil segmen sukses maupun gagal', async () => {
    const route = await import('@/app/api/v1/integrations/kipapp/kirim/receipt/route');

    mocks.recordReceipt.mockResolvedValueOnce(
      ok({
        receipt: { id: 'rcpt-1', externalId: 'keg-101' },
        summary: { status: 'terkirim', eligible: true, hasLocalOnlyEvidence: false },
      }),
    );

    const okRes = await route.POST(
      post(
        'http://test/receipt',
        JSON.stringify({
          aktivitasId: 'akt-1',
          segmentStart: '2026-03-25',
          segmentEnd: '2026-03-31',
          payloadHash: 'abc123',
          success: true,
          externalId: 'keg-101',
        }),
      ),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toMatchObject({
      success: true,
      data: { receipt: { externalId: 'keg-101' }, summary: { status: 'terkirim' } },
    });
    expect(mocks.recordReceipt).toHaveBeenCalledWith(
      expect.objectContaining({
        aktivitasId: 'akt-1',
        pegawaiId: 'peg-1',
        externalId: 'keg-101',
        success: true,
      }),
    );
  });
});
