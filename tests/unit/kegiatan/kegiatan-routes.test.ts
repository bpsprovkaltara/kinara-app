import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = hoisted(() => ({
  auth: vi.fn(), findById: vi.fn(), list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(),
  access: vi.fn(), editAccess: vi.fn(), invalidate: vi.fn(),
}));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/application/composition/kegiatan', () => ({
  resolveKegiatanRepository: () => ({ findByIdInScope: mocks.findById }),
  resolveListKegiatanUseCase: () => ({ execute: mocks.list }),
  resolveCreateKegiatanUseCase: () => ({ execute: mocks.create }),
  resolveUpdateKegiatanUseCase: () => ({ execute: mocks.update }),
  resolveDeleteKegiatanUseCase: () => ({ execute: mocks.remove }),
}));
vi.mock('@/application/policies/access-kegiatan-policy', () => ({
  evaluateKegiatanAccessPolicy: mocks.access,
  evaluateKegiatanEditAccessPolicy: mocks.editAccess,
}));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: mocks.invalidate }));

const PROYEK = '11111111-1111-4111-8111-111111111111';
const ID = 'keg-1';
const params = { params: Promise.resolve({ id: ID }) };
const session = { user: { pegawai: { id: 'p1', role: 'PEGAWAI', unitKerja: { id: 'u1' } } } };
const entity = { toJSON: () => ({ id: ID }) };
const send = (method: string, body?: unknown, path = `/api/v1/kegiatan/${ID}`) =>
  new NextRequest(`http://test${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });

describe('route /api/v1/kegiatan', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(session);
    mocks.access.mockResolvedValue({ allowed: true });
    mocks.editAccess.mockResolvedValue({ allowed: true });
    mocks.list.mockResolvedValue(ok({ data: [entity], total: 1 }));
    mocks.create.mockResolvedValue(ok({ kegiatan: entity }));
    mocks.update.mockResolvedValue(ok({ kegiatan: entity }));
    mocks.remove.mockResolvedValue(ok(undefined));
  });

  it('GET list: 401, 400 filter invalid, dan scope fail-closed tanpa pegawai', async () => {
    const { GET } = await import('@/app/api/v1/kegiatan/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(send('GET', undefined, '/api/v1/kegiatan'))).status).toBe(401);
    expect((await GET(send('GET', undefined, '/api/v1/kegiatan?proyekId=x'))).status).toBe(400);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    const res = await GET(send('GET', undefined, `/api/v1/kegiatan?proyekId=${PROYEK}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ data: [{ id: ID }], total: 1 });
    expect(mocks.list.mock.calls[0][0].filters).toMatchObject({ proyekId: PROYEK, scope: { pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null } });
  });

  it('POST: 401, 400, 403 policy, dan 201 sukses dengan invalidasi', async () => {
    const { POST } = await import('@/app/api/v1/kegiatan/route');
    const path = '/api/v1/kegiatan';
    mocks.auth.mockResolvedValueOnce(null);
    expect((await POST(send('POST', {}, path))).status).toBe(401);
    expect((await POST(send('POST', { name: 'x' }, path))).status).toBe(400);
    mocks.access.mockResolvedValueOnce({ allowed: false, reason: 'Bukan anggota' });
    const denied = await POST(send('POST', { proyekId: PROYEK, name: 'Kegiatan' }, path));
    expect(denied.status).toBe(403);
    expect((await denied.json()).error).toBe('Bukan anggota');
    mocks.access.mockResolvedValueOnce({ allowed: false });
    expect((await POST(send('POST', { proyekId: PROYEK, name: 'Kegiatan' }, path))).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
    expect((await POST(send('POST', { proyekId: PROYEK, name: 'Kegiatan' }, path))).status).toBe(201);
    expect(mocks.access).toHaveBeenLastCalledWith(expect.anything(), 'p1', PROYEK);
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });

  it('GET detail: 401, 404 di luar scope, 200 di dalam scope', async () => {
    const { GET } = await import('@/app/api/v1/kegiatan/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(send('GET'), params)).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    mocks.findById.mockResolvedValueOnce(null);
    expect((await GET(send('GET'), params)).status).toBe(404);
    expect(mocks.findById).toHaveBeenLastCalledWith(ID, { pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
    mocks.findById.mockResolvedValueOnce(entity);
    expect((await GET(send('GET'), params)).status).toBe(200);
    expect(mocks.findById).toHaveBeenLastCalledWith(ID, { pegawaiId: 'p1', role: 'PEGAWAI', unitKerjaId: 'u1' });
  });

  it('PATCH detail: 401, 400, 403 policy, 200 sukses', async () => {
    const { PATCH } = await import('@/app/api/v1/kegiatan/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await PATCH(send('PATCH', {}), params)).status).toBe(401);
    expect((await PATCH(send('PATCH', { code: 'SALAH' }), params)).status).toBe(400);
    mocks.editAccess.mockResolvedValueOnce({ allowed: false, reason: 'Hanya ketua' });
    expect((await PATCH(send('PATCH', { name: 'Baru' }), params)).status).toBe(403);
    mocks.editAccess.mockResolvedValueOnce({ allowed: false });
    expect((await PATCH(send('PATCH', { name: 'Baru' }), params)).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
    expect((await PATCH(send('PATCH', { name: 'Baru' }), params)).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ id: ID, data: { name: 'Baru' } });
  });

  it('DELETE detail: 401, 403 policy, 204 sukses dengan invalidasi', async () => {
    const { DELETE } = await import('@/app/api/v1/kegiatan/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await DELETE(send('DELETE'), params)).status).toBe(401);
    mocks.editAccess.mockResolvedValueOnce({ allowed: false, reason: 'Hanya ketua' });
    expect((await DELETE(send('DELETE'), params)).status).toBe(403);
    mocks.editAccess.mockResolvedValueOnce({ allowed: false });
    expect((await DELETE(send('DELETE'), params)).status).toBe(403);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect((await DELETE(send('DELETE'), params)).status).toBe(204);
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });
});
