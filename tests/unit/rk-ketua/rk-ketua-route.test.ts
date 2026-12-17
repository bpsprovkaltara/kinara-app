import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = hoisted(() => ({ auth: vi.fn(), findAll: vi.fn(), count: vi.fn(), create: vi.fn(), isKetua: vi.fn(), invalidate: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/application/composition/rk-ketua', () => ({
  resolveRKKetuaRepository: () => ({ findAllInScope: mocks.findAll, countInScope: mocks.count }),
  resolveCreateRKKetuaUseCase: () => ({ execute: mocks.create }),
}));
vi.mock('@/application/policies/team-membership', () => ({ isKetuaTim: mocks.isKetua }));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: mocks.invalidate }));

const IKU = '11111111-1111-4111-8111-111111111111';
const TIM = '22222222-2222-4222-8222-222222222222';
const body = { ikuId: IKU, timId: TIM, name: 'RK Ketua' };
const pegawai = (role: string) => ({ user: { pegawai: { id: 'p1', role, unitKerja: { id: 'u1' } } } });
const post = (data: unknown) => new NextRequest('http://test/api/v1/rk-ketua', { method: 'POST', body: JSON.stringify(data) });
const get = (query = '') => new NextRequest(`http://test/api/v1/rk-ketua${query}`);

describe('route /api/v1/rk-ketua', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(pegawai('PPK'));
    mocks.findAll.mockResolvedValue([{ toJSON: () => ({ id: 'r1' }) }]);
    mocks.count.mockResolvedValue(1);
    mocks.create.mockImplementation(async (data) => ok({ rkKetua: { toJSON: () => data } }));
  });

  it('GET 401 tanpa sesi dan 400 untuk query invalid', async () => {
    const { GET } = await import('@/app/api/v1/rk-ketua/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(get())).status).toBe(401);
    expect((await GET(get('?timId=bukan-uuid'))).status).toBe(400);
  });

  it('GET default page 1 limit 20; sesi tanpa pegawai fail-closed', async () => {
    const { GET } = await import('@/app/api/v1/rk-ketua/route');
    mocks.auth.mockResolvedValueOnce({ user: {} });
    const res = await GET(get(`?timId=${TIM}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ data: [{ id: 'r1' }], total: 1 });
    expect(mocks.findAll).toHaveBeenCalledWith({ timId: TIM, page: 1, limit: 20 }, { pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
  });

  it('POST 401 dan 400 validasi', async () => {
    const { POST } = await import('@/app/api/v1/rk-ketua/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await POST(post(body))).status).toBe(401);
    expect((await POST(post({ ...body, ikuId: 'x' }))).status).toBe(400);
  });

  it('POST oleh PPK langsung DISETUJUI tanpa cek ketua', async () => {
    const { POST } = await import('@/app/api/v1/rk-ketua/route');
    const res = await POST(post(body));
    expect(res.status).toBe(201);
    expect((await res.json()).data.status).toBe('DISETUJUI');
    expect(mocks.isKetua).not.toHaveBeenCalled();
    expect(mocks.invalidate).toHaveBeenCalled();
  });

  it('POST oleh ketua tim mulai DRAFT; non-ketua dan sesi tanpa pegawai 403', async () => {
    const { POST } = await import('@/app/api/v1/rk-ketua/route');
    mocks.auth.mockResolvedValue(pegawai('PEGAWAI'));
    mocks.isKetua.mockResolvedValueOnce(true);
    const res = await POST(post(body));
    expect(res.status).toBe(201);
    expect((await res.json()).data.status).toBe('DRAFT');
    expect(mocks.isKetua).toHaveBeenCalledWith(expect.anything(), 'p1', TIM);
    mocks.isKetua.mockResolvedValueOnce(false);
    expect((await POST(post(body))).status).toBe(403);
    mocks.auth.mockResolvedValueOnce({ user: {} });
    expect((await POST(post(body))).status).toBe(403);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
});
