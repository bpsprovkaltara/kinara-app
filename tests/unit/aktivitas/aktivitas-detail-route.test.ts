import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = hoisted(() => ({ auth: vi.fn(), findById: vi.fn(), update: vi.fn(), remove: vi.fn(), policy: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: vi.fn() }));
vi.mock('@/application/composition/aktivitas', () => ({
  resolveAktivitasRepository: () => ({ findByIdInScope: mocks.findById }),
  resolveUpdateAktivitasUseCase: () => ({ execute: mocks.update }),
  resolveDeleteAktivitasUseCase: () => ({ execute: mocks.remove }),
}));
vi.mock('@/application/policies/access-aktivitas-policy', () => ({ evaluateAktivitasAccessPolicy: mocks.policy }));

const ID = 'akt-1';
const params = { params: Promise.resolve({ id: ID }) };
const entity = { statusTautan: 'TERTAUT', toJSON: () => ({ id: ID }) };
const send = (method: string, body?: unknown) =>
  new NextRequest(`http://test/api/v1/aktivitas/${ID}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });

describe('route /api/v1/aktivitas/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { pegawai: { id: 'p1', role: 'PEGAWAI', unitKerja: { id: 'u1' } } } });
    mocks.policy.mockResolvedValue({ allowed: true });
    mocks.update.mockResolvedValue(ok({ aktivitas: entity }));
    mocks.remove.mockResolvedValue(ok(undefined));
  });

  it('GET: scope fail-closed tanpa pegawai dan statusTautan ikut di response', async () => {
    const { GET } = await import('@/app/api/v1/aktivitas/[id]/route');
    mocks.auth.mockResolvedValueOnce({ user: {} });
    mocks.findById.mockResolvedValueOnce(null);
    expect((await GET(send('GET'), params)).status).toBe(404);
    expect(mocks.findById).toHaveBeenLastCalledWith(ID, { pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
    mocks.findById.mockResolvedValueOnce(entity);
    expect((await (await GET(send('GET'), params)).json()).data).toEqual({ id: ID, statusTautan: 'TERTAUT' });
  });

  it('PATCH: 401 tanpa sesi/pegawai, 403 policy, 400 body kosong atau invalid', async () => {
    const { PATCH } = await import('@/app/api/v1/aktivitas/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await PATCH(send('PATCH', { name: 'x' }), params)).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    expect((await PATCH(send('PATCH', { name: 'x' }), params)).status).toBe(401);
    mocks.policy.mockResolvedValueOnce({ allowed: false, reason: 'Bukan pemilik' });
    expect((await PATCH(send('PATCH', { name: 'x' }), params)).status).toBe(403);
    mocks.policy.mockResolvedValueOnce({ allowed: false });
    expect((await PATCH(send('PATCH', { name: 'x' }), params)).status).toBe(403);
    expect((await PATCH(send('PATCH', {}), params)).status).toBe(400);
    expect((await PATCH(send('PATCH', { status: 'SALAH' }), params)).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('PATCH: tanggal string → Date, kosong → null, absen → undefined', async () => {
    const { PATCH } = await import('@/app/api/v1/aktivitas/[id]/route');
    const res = await PATCH(send('PATCH', { startDate: '2026-11-01', dueDate: '', name: 'Baru' }), params);
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ id: ID, statusTautan: 'TERTAUT' });
    const { data } = mocks.update.mock.calls[0][0];
    expect(data.startDate).toEqual(new Date('2026-11-01'));
    expect(data.dueDate).toBeNull();
    expect(data.completedAt).toBeUndefined();
    mocks.update.mockResolvedValueOnce(ok({ aktivitas: undefined }));
    expect((await PATCH(send('PATCH', { completedAt: '2026-11-02' }), params)).status).toBe(200);
    expect(mocks.update.mock.calls[1][0].data.completedAt).toEqual(new Date('2026-11-02'));
  });

  it('DELETE: 401, 403 policy, 200 sukses', async () => {
    const { DELETE } = await import('@/app/api/v1/aktivitas/[id]/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await DELETE(send('DELETE'), params)).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    expect((await DELETE(send('DELETE'), params)).status).toBe(401);
    mocks.policy.mockResolvedValueOnce({ allowed: false });
    expect((await DELETE(send('DELETE'), params)).status).toBe(403);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect((await DELETE(send('DELETE'), params)).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith({ id: ID });
  });
});
