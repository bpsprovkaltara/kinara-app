import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { NextRequest } from 'next/server';
import { ok } from '@/shared-kernel/result';

const mocks = hoisted(() => ({ auth: vi.fn(), list: vi.fn(), create: vi.fn(), access: vi.fn(), invalidate: vi.fn(), notify: vi.fn() }));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: {} }));
vi.mock('@/application/composition/rk-anggota', () => ({
  resolveListRKAnggotaUseCase: () => ({ execute: mocks.list }),
  resolveCreateRKAnggotaUseCase: () => ({ execute: mocks.create }),
}));
vi.mock('@/application/policies/access-rk-anggota-policy', () => ({ evaluateRKAnggotaCreateAccess: mocks.access }));
vi.mock('@/infrastructure/cache/api-cache-invalidation', () => ({ invalidatePlanningViews: mocks.invalidate }));
vi.mock('@/application/composition/assignment-push', () => ({ resolveAssignmentPushNotifier: () => ({ notify: mocks.notify }) }));

const PROYEK = '11111111-1111-4111-8111-111111111111';
const ANGGOTA = '22222222-2222-4222-8222-222222222222';
const body = { proyekId: PROYEK, pegawaiIds: [ANGGOTA], name: 'RK Anggota' };
const pegawai = (role: string) => ({ user: { pegawai: { id: 'p1', role, unitKerja: { id: 'u1' } } } });
const req = (method: string, query = '', data?: unknown) =>
  new NextRequest(`http://test/api/v1/rk-anggota${query}`, { method, body: data === undefined ? undefined : JSON.stringify(data) });
const row = (anggota?: unknown[]) => ({
  toJSON: () => ({ id: 'r1', proyekId: PROYEK, code: 'RKA-01', name: 'RK', status: 'DRAFT', sortOrder: 1, createdAt: new Date(0), updatedAt: new Date(0), anggota }),
});

describe('route /api/v1/rk-anggota', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(pegawai('PEGAWAI'));
    mocks.access.mockResolvedValue({ ok: true });
    mocks.create.mockResolvedValue(ok({ rkAnggota: { id: 'r1', toJSON: () => ({ id: 'r1' }) }, addedPegawaiIds: [ANGGOTA] }));
  });

  it('GET: 401 tanpa sesi dan 400 untuk filter invalid', async () => {
    const { GET } = await import('@/app/api/v1/rk-anggota/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(req('GET'))).status).toBe(401);
    expect((await GET(req('GET', '?proyekId=x'))).status).toBe(400);
  });

  it('GET: scope fail-closed dan DTO mengisi default untuk anggota/pegawai kosong', async () => {
    const { GET } = await import('@/app/api/v1/rk-anggota/route');
    mocks.auth.mockResolvedValueOnce({ user: {} });
    mocks.list.mockResolvedValueOnce(ok({ data: [row(undefined), row([{ id: 'a1', pegawaiId: ANGGOTA }])], total: 2 }));
    const res = await GET(req('GET'));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data[0]).toMatchObject({ description: null, anggota: [] });
    expect(json.data[1].anggota[0].pegawai).toEqual({ id: '', namaLengkap: '', nip: '', jabatan: '' });
    expect(mocks.list.mock.calls[0][0].filters.scope).toEqual({ pegawaiId: '__no_pegawai__', role: '', unitKerjaId: null });
  });

  it('POST: 401 tanpa sesi atau tanpa pegawai, 400 body invalid', async () => {
    const { POST } = await import('@/app/api/v1/rk-anggota/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await POST(req('POST', '', body))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { id: '' } } });
    expect((await POST(req('POST', '', body))).status).toBe(401);
    expect((await POST(req('POST', '', { ...body, pegawaiIds: [] }))).status).toBe(400);
    expect(mocks.access).not.toHaveBeenCalled();
  });

  it('POST: keputusan policy not_found 404 dan forbidden 403', async () => {
    const { POST } = await import('@/app/api/v1/rk-anggota/route');
    mocks.access.mockResolvedValueOnce({ ok: false, kind: 'not_found', reason: 'Proyek tidak ditemukan' });
    expect((await POST(req('POST', '', body))).status).toBe(404);
    mocks.access.mockResolvedValueOnce({ ok: false, kind: 'forbidden', reason: 'Bukan ketua' });
    expect((await POST(req('POST', '', body))).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('POST: admin diteruskan ke policy; push hanya bila ada anggota baru', async () => {
    const { POST } = await import('@/app/api/v1/rk-anggota/route');
    mocks.auth.mockResolvedValueOnce(pegawai('ADMIN_HR'));
    expect((await POST(req('POST', '', body))).status).toBe(201);
    expect(mocks.access).toHaveBeenCalledWith(expect.anything(), { pegawaiId: 'p1', proyekId: PROYEK, pegawaiIds: [ANGGOTA], isAdmin: true });
    expect(mocks.notify).toHaveBeenCalledWith([{ rkAnggotaId: 'r1', pegawaiIds: [ANGGOTA] }]);
    mocks.create.mockResolvedValueOnce(ok({ rkAnggota: { id: 'r1', toJSON: () => ({ id: 'r1' }) }, addedPegawaiIds: [] }));
    expect((await POST(req('POST', '', body))).status).toBe(201);
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.invalidate).toHaveBeenCalledTimes(2);
  });
});
