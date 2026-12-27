import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), list: vi.fn(), create: vi.fn(), access: vi.fn(), owner: vi.fn(), dueDate: vi.fn(), invalidate: vi.fn(),
}));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: mocks.invalidate }));
vi.mock('@/application/composition/aktivitas', () => ({
  resolveListAktivitasUseCase: () => ({ execute: mocks.list }),
  resolveCreateAktivitasUseCase: () => ({ execute: mocks.create }),
}));
vi.mock('@/application/policies/access-aktivitas-policy', () => ({
  evaluateCreateAktivitasAccess: mocks.access,
  resolveCreateAktivitasOwner: mocks.owner,
  assertDueDateWithinSiklus: mocks.dueDate,
}));

const RKA = '11111111-1111-4111-8111-111111111111';
const SIKLUS = '22222222-2222-4222-8222-222222222222';
const created = { statusTautan: 'TERTAUT', toJSON: () => ({ id: 'a1' }) };
const req = (method: string, data?: unknown) =>
  new NextRequest('http://test/api/v1/aktivitas', { method, body: data === undefined ? undefined : JSON.stringify(data) });
const minimal = (overrides: Record<string, unknown> = {}) => ({
  toJSON: () => ({ id: 'a1', rkAnggotaId: null, code: 'CTT-0001', name: 'Catatan', status: 'TODO', sortOrder: 1, createdAt: new Date(0), updatedAt: new Date(0), ...overrides }),
  statusTautan: 'BELUM_TERTAUT',
});

describe('route /api/v1/aktivitas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { pegawai: { id: 'p1', role: 'PEGAWAI', unitKerja: { id: 'u1' } } } });
    mocks.owner.mockImplementation(async (_prisma, actor, requested) => requested ?? actor);
    mocks.access.mockResolvedValue({ allowed: true });
    mocks.create.mockResolvedValue(ok({ aktivitas: created }));
  });

  it('GET: 401 tanpa sesi; DTO memberi default dan scope fail-closed', async () => {
    const { GET } = await import('@/app/api/v1/aktivitas/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(req('GET'))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    mocks.list.mockResolvedValueOnce(ok({
      data: [minimal(), minimal({ rkAnggota: { id: 'r', code: 'RKA-01', name: 'RK', anggota: [], proyek: undefined } })],
      total: 2,
    }));
    const json = await (await GET(req('GET'))).json();
    expect(json.data[0]).toMatchObject({ origin: 'TOP_DOWN', tipePeriode: 'PERIODIK', pegawaiId: null, rkAnggota: null, kegiatan: null });
    expect(json.data[1].rkAnggota.rkAnggota.proyekId).toBe('');
    expect(json.data[1].tim).toBeNull();
    expect(mocks.list.mock.calls[0][0].filters.scope).toEqual({ pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
  });

  it('GET: statusCounts hanya diminta dan dikirim bila includeStatusCounts=true', async () => {
    const { GET } = await import('@/app/api/v1/aktivitas/route');
    const get = (query: string) => GET(new NextRequest(`http://test/api/v1/aktivitas${query}`));

    mocks.list.mockResolvedValueOnce(ok({ data: [], total: 0, statusCounts: undefined }));
    expect(await (await get('')).json()).not.toHaveProperty('statusCounts');
    expect(mocks.list.mock.calls[0][0].includeStatusCounts).toBeUndefined();

    mocks.list.mockResolvedValueOnce(ok({ data: [], total: 0, statusCounts: { TODO: 3, DONE: 21 } }));
    const json = await (await get('?includeStatusCounts=true&status=TODO')).json();
    expect(json.statusCounts).toEqual({ TODO: 3, DONE: 21 });
    expect(mocks.list.mock.calls[1][0].includeStatusCounts).toBe(true);

    expect((await get('?includeStatusCounts=ya')).status).toBe(400);
  });

  it('POST: 401 tanpa sesi atau tanpa pegawai, 400 body invalid', async () => {
    const { POST } = await import('@/app/api/v1/aktivitas/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await POST(req('POST', { name: 'x' }))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    expect((await POST(req('POST', { name: 'x' }))).status).toBe(401);
    expect((await POST(req('POST', { name: '' }))).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('POST tertaut: policy menolak dengan atau tanpa alasan', async () => {
    const { POST } = await import('@/app/api/v1/aktivitas/route');
    mocks.access.mockResolvedValueOnce({ allowed: false, reason: 'Bukan anggota RK' });
    expect((await POST(req('POST', { rkAnggotaId: RKA, name: 'Tugas' }))).status).toBe(403);
    mocks.access.mockResolvedValueOnce({ allowed: false });
    expect((await POST(req('POST', { rkAnggotaId: RKA, name: 'Tugas' }))).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('POST tertaut dengan siklus+dueDate memvalidasi rentang; pegawaiId null bila tidak dikirim', async () => {
    const { POST } = await import('@/app/api/v1/aktivitas/route');
    const res = await POST(req('POST', { rkAnggotaId: RKA, siklusId: SIKLUS, dueDate: '2026-11-10', startDate: '2026-11-01', name: 'Tugas' }));
    expect(res.status).toBe(201);
    expect((await res.json()).data).toEqual({ id: 'a1', statusTautan: 'TERTAUT' });
    expect(mocks.dueDate).toHaveBeenCalledWith(expect.anything(), SIKLUS, '2026-11-10');
    expect(mocks.create.mock.calls[0][0]).toMatchObject({ pegawaiId: null, dueDate: new Date('2026-11-10'), startDate: new Date('2026-11-01') });
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
  });

  it('POST tertaut tanpa dueDate tidak memvalidasi siklus; belum tertaut memakai pemilik', async () => {
    const { POST } = await import('@/app/api/v1/aktivitas/route');
    expect((await POST(req('POST', { rkAnggotaId: RKA, siklusId: SIKLUS, name: 'Tugas' }))).status).toBe(201);
    expect(mocks.dueDate).not.toHaveBeenCalled();
    mocks.create.mockResolvedValueOnce(ok({ aktivitas: undefined }));
    expect((await POST(req('POST', { name: 'Catatan' }))).status).toBe(201);
    expect(mocks.access).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[1][0]).toMatchObject({ pegawaiId: 'p1', startDate: undefined, dueDate: undefined });
  });
});
