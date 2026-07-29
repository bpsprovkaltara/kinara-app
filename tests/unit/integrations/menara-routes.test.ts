import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), runIncremental: vi.fn(), runSnapshot: vi.fn(), status: vi.fn(), saveMappings: vi.fn(), cronValid: vi.fn(),
}));
vi.mock('@/infrastructure/auth/auth', () => ({ auth: mocks.auth }));
vi.mock('@/interface-adapters/http/cron-auth', () => ({ isValidCronSecret: mocks.cronValid }));
vi.mock('@/application/composition/menara-sync', () => ({
  resolveMenaraSyncService: () => ({ runIncremental: mocks.runIncremental, runSnapshot: mocks.runSnapshot }),
  getMenaraSyncStatus: mocks.status,
  saveMenaraUnitMappings: mocks.saveMappings,
}));

const admin = { user: { pegawai: { role: 'ADMIN_HR' } } };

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

  it('cron fail-closed dan hanya menjalankan incremental', async () => {
    const route = await import('@/app/api/v1/cron/integrations/menara/route');
    mocks.cronValid.mockReturnValueOnce(false);
    expect((await route.POST(new NextRequest('http://test', { method: 'POST' }))).status).toBe(401);
    mocks.runIncremental.mockResolvedValueOnce({ mode: 'incremental' });
    expect((await route.POST(new NextRequest('http://test', { method: 'POST', headers: { 'x-cron-secret': 'ok' } }))).status).toBe(200);
    expect(mocks.runSnapshot).not.toHaveBeenCalled();
  });
});
