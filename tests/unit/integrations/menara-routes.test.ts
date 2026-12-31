import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), runIncremental: vi.fn(), runSnapshot: vi.fn(), status: vi.fn(), saveMappings: vi.fn(), cronValid: vi.fn(),
  revokeDrive: vi.fn(),
}));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/interface-adapters/http/cron-auth', () => ({ isValidCronSecret: mocks.cronValid }));
vi.mock('@/application/composition/google-drive', () => ({ revokeIneligibleDriveConnections: mocks.revokeDrive }));
vi.mock('@/application/composition/menara-sync', () => ({
  resolveMenaraSyncService: () => ({ runIncremental: mocks.runIncremental, runSnapshot: mocks.runSnapshot }),
  getMenaraSyncStatus: mocks.status,
  saveMenaraUnitMappings: mocks.saveMappings,
}));

const admin = { user: { pegawai: { role: 'UMUM' } } };

describe('route integrasi Menara', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); mocks.cronValid.mockReturnValue(true); });

  it('menolak role non-admin dan body snapshot tanpa konfirmasi', async () => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await route.POST(new NextRequest('http://test', { method: 'POST', body: '{"mode":"incremental"}' }))).status).toBe(403);
    expect((await route.POST(new NextRequest('http://test', { method: 'POST', body: '{"mode":"snapshot"}' }))).status).toBe(400);
  });

  it('menjalankan incremental dan memetakan overlap ke 409', async () => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    mocks.runIncremental.mockResolvedValueOnce({ mode: 'incremental' });
    expect((await route.POST(new NextRequest('http://test', { method: 'POST', body: '{"mode":"incremental"}' }))).status).toBe(200);
    mocks.runIncremental.mockRejectedValueOnce(Object.assign(new Error('busy'), { code: 'SYNC_ALREADY_RUNNING' }));
    expect((await route.POST(new NextRequest('http://test', { method: 'POST', body: '{"mode":"incremental"}' }))).status).toBe(409);
  });

  it('cron fail-closed dan menjalankan incremental secara bawaan', async () => {
    const route = await import('@/app/api/v1/cron/integrations/menara/route');
    mocks.cronValid.mockReturnValueOnce(false);
    expect((await route.POST(new NextRequest('http://test', { method: 'POST' }))).status).toBe(401);
    mocks.runIncremental.mockResolvedValueOnce({ mode: 'incremental' });
    expect((await route.POST(new NextRequest('http://test', { method: 'POST', headers: { 'x-cron-secret': 'ok' } }))).status).toBe(200);
    expect(mocks.runSnapshot).not.toHaveBeenCalled();
  });

  it('cron ?mode=snapshot tidak membocorkan NIP atau email ke log penjadwal', async () => {
    const route = await import('@/app/api/v1/cron/integrations/menara/route');
    const run = (query: string) => route.POST(new NextRequest(`http://test/${query}`, { method: 'POST', headers: { 'x-cron-secret': 'ok' } }));
    mocks.runSnapshot.mockResolvedValueOnce({ mode: 'snapshot', conflicts: 1, unmatchedUnits: [], identityConflicts: [{ nip: '199001012020011001' }], emailConflicts: ['ayu@test.id'] });
    const response = await run('?mode=snapshot');
    expect((await response.json()).data).toEqual({ mode: 'snapshot', conflicts: 1 });
    expect(mocks.runSnapshot).toHaveBeenCalledWith({ dryRun: false });
    expect((await run('?mode=hapus')).status).toBe(400);
  });
});

describe('route crosswalk unit Menara dan kegagalan cron', () => {
  const put = (body: string) => new NextRequest('http://test', { method: 'PUT', body });
  const valid = JSON.stringify({ mappings: [{ menaraUnitKerjaId: 'm-1', unitKerjaId: '11111111-1111-4111-8111-111111111111' }] });

  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); mocks.cronValid.mockReturnValue(true); });

  it('401 tanpa sesi, 403 non-admin, 400 untuk JSON rusak atau mapping invalid', async () => {
    const route = await import('@/app/api/v1/integrations/menara/unit-mappings/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.PUT(put(valid))).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'PEGAWAI' } } });
    expect((await route.PUT(put(valid))).status).toBe(403);
    expect((await route.PUT(put('bukan-json'))).status).toBe(400);
    const invalid = await route.PUT(put('{"mappings":[]}'));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).code).toBe('VALIDATION_ERROR');
    expect(mocks.saveMappings).not.toHaveBeenCalled();
  });

  it('menyimpan mapping; unit tidak ditemukan 404, kegagalan lain 409', async () => {
    const route = await import('@/app/api/v1/integrations/menara/unit-mappings/route');
    mocks.saveMappings.mockResolvedValueOnce({ saved: 1 });
    expect((await route.PUT(put(valid))).status).toBe(200);
    mocks.saveMappings.mockRejectedValueOnce(new Error('UNIT_KERJA_NOT_FOUND'));
    const notFound = await route.PUT(put(valid));
    expect(notFound.status).toBe(404);
    expect((await notFound.json()).code).toBe('NOT_FOUND');
    mocks.saveMappings.mockRejectedValueOnce('bukan-error');
    expect((await route.PUT(put(valid))).status).toBe(409);
  });

  it('cron memetakan kode kegagalan sync ke 409, 400, dan 502', async () => {
    const route = await import('@/app/api/v1/cron/integrations/menara/route');
    const run = () => route.POST(new NextRequest('http://test', { method: 'POST', headers: { 'x-cron-secret': 'ok' } }));
    mocks.runIncremental.mockRejectedValueOnce(Object.assign(new Error('busy'), { code: 'SYNC_ALREADY_RUNNING' }));
    expect((await run()).status).toBe(409);
    mocks.runIncremental.mockRejectedValueOnce(Object.assign(new Error('cursor'), { code: 'INITIAL_SNAPSHOT_REQUIRED' }));
    expect((await run()).status).toBe(400);
    mocks.runIncremental.mockRejectedValueOnce(new Error('upstream down'));
    const failed = await run();
    expect(failed.status).toBe(502);
    expect((await failed.json()).code).toBe('MENARA_SYNC_FAILED');
  });
});

describe('route status dan sync manual Menara', () => {
  const post = (body: string) => new NextRequest('http://test', { method: 'POST', body });

  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); });

  it('GET status: 401 tanpa sesi, 403 non-admin, 200 untuk admin', async () => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.GET()).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { pegawai: { role: 'AUDITOR' } } });
    expect((await route.GET()).status).toBe(403);
    mocks.status.mockResolvedValueOnce({ lastRun: null });
    expect((await route.GET()).status).toBe(200);
  });

  it('POST: 401 tanpa sesi dan 400 untuk body bukan JSON', async () => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    mocks.auth.mockResolvedValueOnce(null);
    expect((await route.POST(post('{"mode":"incremental"}'))).status).toBe(401);
    expect((await route.POST(post('bukan-json'))).status).toBe(400);
  });

  it('snapshot dryRun dan confirm meneruskan flag dryRun yang benar', async () => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    mocks.runSnapshot.mockResolvedValue({ mode: 'snapshot' });
    expect((await route.POST(post('{"mode":"snapshot","dryRun":true}'))).status).toBe(200);
    expect(mocks.runSnapshot).toHaveBeenLastCalledWith({ dryRun: true });
    expect((await route.POST(post('{"mode":"snapshot","confirm":true}'))).status).toBe(200);
    expect(mocks.runSnapshot).toHaveBeenLastCalledWith({ dryRun: false });
  });

  it.each([
    ['INITIAL_SNAPSHOT_REQUIRED', 400],
    ['SNAPSHOT_VALIDATION_FAILED', 400],
    [undefined, 502],
  ])('kode kegagalan %s → %d', async (code, status) => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    mocks.runSnapshot.mockRejectedValueOnce(code ? Object.assign(new Error('x'), { code }) : 'string-error');
    const res = await route.POST(post('{"mode":"snapshot","confirm":true}'));
    expect(res.status).toBe(status);
    expect((await res.json()).code).toBe(code ?? 'MENARA_SYNC_FAILED');
  });
});

describe('pencabutan izin Drive pegawai nonaktif sesudah sync Menara', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue(admin); mocks.cronValid.mockReturnValue(true); });

  it('cron: berjalan saat sync berhasil maupun gagal, tidak saat secret atau mode salah', async () => {
    const route = await import('@/app/api/v1/cron/integrations/menara/route');
    const run = (query = '') => route.POST(new NextRequest(`http://test/${query}`, { method: 'POST' }));
    mocks.cronValid.mockReturnValueOnce(false);
    await run();
    await run('?mode=hapus');
    expect(mocks.revokeDrive).not.toHaveBeenCalled();
    mocks.runIncremental.mockResolvedValueOnce({ mode: 'incremental' });
    await run();
    expect(mocks.revokeDrive).toHaveBeenCalledTimes(1);
    mocks.runIncremental.mockRejectedValueOnce(new Error('upstream down'));
    expect((await run()).status).toBe(502);
    expect(mocks.revokeDrive).toHaveBeenCalledTimes(2);
  });

  it('manual: berjalan saat sync berhasil maupun gagal, tidak saat dryRun', async () => {
    const route = await import('@/app/api/v1/integrations/menara/sync/route');
    const run = (body: string) => route.POST(new NextRequest('http://test', { method: 'POST', body }));
    mocks.runSnapshot.mockResolvedValueOnce({ mode: 'snapshot' });
    await run('{"mode":"snapshot","dryRun":true}');
    expect(mocks.revokeDrive).not.toHaveBeenCalled();
    mocks.runSnapshot.mockResolvedValueOnce({ mode: 'snapshot' });
    await run('{"mode":"snapshot","confirm":true}');
    mocks.runIncremental.mockRejectedValueOnce(new Error('upstream down'));
    expect((await run('{"mode":"incremental"}')).status).toBe(502);
    expect(mocks.revokeDrive).toHaveBeenCalledTimes(2);
  });
});
