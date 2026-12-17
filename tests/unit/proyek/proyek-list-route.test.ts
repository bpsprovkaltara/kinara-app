import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = hoisted(() => ({ auth: vi.fn(), list: vi.fn(), create: vi.fn(), access: vi.fn(), invalidate: vi.fn(), notify: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/application/composition/proyek', () => ({
  resolveListProyekUseCase: () => ({ execute: mocks.list }),
  resolveCreateProyekUseCase: () => ({ execute: mocks.create }),
}));
vi.mock('@/application/policies/access-proyek-policy', () => ({ evaluateProyekAccessPolicy: mocks.access }));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: mocks.invalidate }));
vi.mock('@/application/services/notification-service', () => ({ notifyProyekPicAssigned: mocks.notify }));

const RKK = '11111111-1111-4111-8111-111111111111';
const PIC = '22222222-2222-4222-8222-222222222222';
const body = { rkKetuaId: RKK, picId: PIC, name: 'Proyek' };
const proyek = { name: 'Proyek', code: 'PRY-01', toJSON: () => ({ id: 'pr1' }) };
const req = (method: string, query = '', data?: unknown) =>
  new NextRequest(`http://test/api/v1/proyek${query}`, { method, body: data === undefined ? undefined : JSON.stringify(data) });

describe('route /api/v1/proyek', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { pegawai: { id: 'p1', role: 'PEGAWAI', unitKerja: { id: 'u1' } } } });
    mocks.list.mockResolvedValue(ok({ data: [proyek], total: 1 }));
    mocks.access.mockResolvedValue({ allowed: true });
    mocks.create.mockResolvedValue(ok({ proyek }));
  });

  it('GET: sesi tanpa pegawai memakai scope fail-closed', async () => {
    const { GET } = await import('@/app/api/v1/proyek/route');
    mocks.auth.mockResolvedValueOnce({ user: {} });
    expect((await GET(req('GET'))).status).toBe(200);
    expect(mocks.list.mock.calls[0][0].filters.scope).toEqual({ pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
  });

  it('POST: 401 tanpa sesi, 403 tanpa pegawai, 400 body invalid', async () => {
    const { POST } = await import('@/app/api/v1/proyek/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await POST(req('POST', '', body))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    expect((await POST(req('POST', '', body))).status).toBe(403);
    expect((await POST(req('POST', '', { ...body, picId: 'x' }))).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('POST: policy menolak dengan atau tanpa alasan', async () => {
    const { POST } = await import('@/app/api/v1/proyek/route');
    mocks.access.mockResolvedValueOnce({ allowed: false, reason: 'Bukan ketua tim' });
    const denied = await POST(req('POST', '', body));
    expect(denied.status).toBe(403);
    expect((await denied.json()).error).toBe('Bukan ketua tim');
    mocks.access.mockResolvedValueOnce({ allowed: false });
    expect((await POST(req('POST', '', body))).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('POST sukses memberi tahu PIC; tanpa proyek di hasil tidak memberi tahu', async () => {
    const { POST } = await import('@/app/api/v1/proyek/route');
    expect((await POST(req('POST', '', body))).status).toBe(201);
    expect(mocks.notify).toHaveBeenCalledWith({ picId: PIC, proyekName: 'Proyek', proyekCode: 'PRY-01' });
    mocks.create.mockResolvedValueOnce(ok({ proyek: undefined }));
    expect((await POST(req('POST', '', body))).status).toBe(201);
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.invalidate).toHaveBeenCalledTimes(2);
  });
});
