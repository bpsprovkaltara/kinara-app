import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = hoisted(() => ({
  auth: vi.fn(), findDetail: vi.fn(), getProyek: vi.fn(), update: vi.fn(), remove: vi.fn(),
  policy: vi.fn(), invalidate: vi.fn(), notify: vi.fn(),
}));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/application/composition/proyek', () => ({
  resolveProyekRepository: () => ({ findDetailByIdInScope: mocks.findDetail }),
  resolveGetProyekUseCase: () => ({ execute: mocks.getProyek }),
  resolveUpdateProyekUseCase: () => ({ execute: mocks.update }),
  resolveDeleteProyekUseCase: () => ({ execute: mocks.remove }),
}));
vi.mock('@/application/policies/access-proyek-policy', () => ({ evaluateProyekEditAccessPolicy: mocks.policy }));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: mocks.invalidate }));
vi.mock('@/application/services/notification-service', () => ({ notifyProyekStatusChanged: mocks.notify }));

const ID = 'proyek-1';
const params = { params: Promise.resolve({ id: ID }) };
const session = { user: { pegawai: { id: 'p1', role: 'PEGAWAI', unitKerja: { id: 'u1' } } } };
const patch = (body: unknown) => new NextRequest(`http://test/api/v1/proyek/${ID}`, { method: 'PATCH', body: JSON.stringify(body) });
const req = () => new NextRequest(`http://test/api/v1/proyek/${ID}`);

describe('route /api/v1/proyek/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(session);
    mocks.policy.mockResolvedValue({ allowed: true });
    mocks.getProyek.mockResolvedValue(ok({ proyek: { status: 'DRAFT', name: 'Proyek', code: 'PRY-01' } }));
    mocks.update.mockResolvedValue(ok({ proyek: { toJSON: () => ({ id: ID }) } }));
    mocks.remove.mockResolvedValue(ok(undefined));
  });

  it('GET 401 tanpa sesi; sesi tanpa pegawai memakai scope fail-closed', async () => {
    const { GET } = await import('@/app/api/v1/proyek/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(req(), params)).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    mocks.findDetail.mockResolvedValueOnce(null);
    expect((await GET(req(), params)).status).toBe(404);
    expect(mocks.findDetail).toHaveBeenCalledWith(ID, { pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
  });

  it('GET mengembalikan detail dalam scope pegawai', async () => {
    const { GET } = await import('@/app/api/v1/proyek/[id]/route');
    mocks.findDetail.mockResolvedValueOnce({ id: ID, pic: null });
    const res = await GET(req(), params);
    expect(res.status).toBe(200);
    expect(mocks.findDetail).toHaveBeenCalledWith(ID, { pegawaiId: 'p1', role: 'PEGAWAI', unitKerjaId: 'u1' });
  });

  it('PATCH 401, 400 validasi, dan 403 dari policy (dengan atau tanpa alasan)', async () => {
    const { PATCH } = await import('@/app/api/v1/proyek/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await PATCH(patch({}), params)).status).toBe(401);
    expect((await PATCH(patch({ code: 'SALAH' }), params)).status).toBe(400);
    mocks.policy.mockResolvedValueOnce({ allowed: false, reason: 'Bukan ketua' });
    const denied = await PATCH(patch({ name: 'Baru' }), params);
    expect(denied.status).toBe(403);
    expect((await denied.json()).error).toBe('Bukan ketua');
    mocks.policy.mockResolvedValueOnce({ allowed: false });
    expect((await PATCH(patch({ name: 'Baru' }), params)).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('PATCH tanpa perubahan status tidak mengirim notifikasi', async () => {
    const { PATCH } = await import('@/app/api/v1/proyek/[id]/route');
    expect((await PATCH(patch({ name: 'Baru' }), params)).status).toBe(200);
    expect((await PATCH(patch({ status: 'DRAFT' }), params)).status).toBe(200);
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.invalidate).toHaveBeenCalledTimes(2);
  });

  it('PATCH perubahan status mengirim notifikasi dengan status sebelumnya', async () => {
    const { PATCH } = await import('@/app/api/v1/proyek/[id]/route');
    expect((await PATCH(patch({ status: 'BERJALAN' }), params)).status).toBe(200);
    expect(mocks.notify).toHaveBeenCalledWith({ proyekId: ID, newStatus: 'BERJALAN', previousStatus: 'DRAFT', proyekName: 'Proyek', proyekCode: 'PRY-01' });
  });

  it('DELETE 401, 403 dari policy, 204 saat sukses', async () => {
    const { DELETE } = await import('@/app/api/v1/proyek/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await DELETE(req(), params)).status).toBe(401);
    mocks.policy.mockResolvedValueOnce({ allowed: false });
    expect((await DELETE(req(), params)).status).toBe(403);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect((await DELETE(req(), params)).status).toBe(204);
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });
});
