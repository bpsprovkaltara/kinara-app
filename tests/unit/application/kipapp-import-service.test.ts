import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';
import { KipappLeaseLostError, type EntryRunResult } from '@/application/services/kipapp/kipapp-entry';
import { NotFoundError } from '@/application/errors/NotFoundError';

const mocks = hoisted(() => ({
  runScope: vi.fn(),
  finalizeRun: vi.fn(),
  acquireForImport: vi.fn(),
  acquireForReprocess: vi.fn(),
}));
vi.mock('@/application/services/kipapp/kipapp-scopes', () => ({ runScope: mocks.runScope }));
vi.mock('@/application/services/kipapp/kipapp-raw-lease', () => ({
  KIPAPP_LEASE_TTL_MS: 1000,
  acquireForImport: mocks.acquireForImport,
  acquireForReprocess: mocks.acquireForReprocess,
  fenceFor: () => async () => undefined,
  finalizeRun: mocks.finalizeRun,
}));

import { createKipappImportService } from '@/application/services/kipapp/kipapp-import-service';

const lease = { rawPayloadId: 'r', batchId: 'b', token: 't', scope: 'rk_proyek', payload: [{}], reused: false };
const committed: EntryRunResult = {
  status: 'PARTIAL',
  counters: { inserted: 1, updated: 0, skipped: 0, failed: 1 },
  errorDetails: [{ entryIndex: 1, code: 'PARENT_MISSING', message: 'induk' }],
  committedUnits: 1,
  errorMessage: 'induk',
  warnings: [],
};
const input = { scope: 'rk_proyek' as const, source: 'test', payload: [{}] };

describe('service impor KIPAPP — jalur gagal finalisasi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.acquireForImport.mockResolvedValue(lease);
    mocks.runScope.mockResolvedValue(committed);
  });

  it('finalisasi gagal: cache tetap diinvalidasi, hasil ERROR, finalisasi ERROR dicoba', async () => {
    mocks.finalizeRun.mockRejectedValueOnce(new Error('db mati')).mockResolvedValueOnce(undefined);
    const invalidateCaches = vi.fn(async () => undefined);
    const result = await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(result).toMatchObject({ status: 'ERROR', errorMessage: 'db mati', counters: { inserted: 1 } });
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
    expect(mocks.finalizeRun).toHaveBeenCalledTimes(2);
    expect(mocks.finalizeRun.mock.calls[1][2]).toMatchObject({ status: 'ERROR' });
  });

  it('lease hilang saat finalisasi: tidak menulis ulang hasil, cache tetap diinvalidasi', async () => {
    mocks.finalizeRun.mockRejectedValueOnce(new KipappLeaseLostError());
    const invalidateCaches = vi.fn(async () => undefined);
    const result = await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(result.status).toBe('ERROR');
    expect(mocks.finalizeRun).toHaveBeenCalledTimes(1);
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
  });

  it('tanpa commit: cache tidak diinvalidasi', async () => {
    mocks.runScope.mockResolvedValueOnce({ ...committed, status: 'ERROR', committedUnits: 0 });
    mocks.finalizeRun.mockResolvedValueOnce(undefined);
    const invalidateCaches = vi.fn(async () => undefined);
    await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(invalidateCaches).not.toHaveBeenCalled();
  });

  it('runScope melempar: hasil ERROR, finalisasi ERROR sekali, cache tidak diinvalidasi', async () => {
    mocks.runScope.mockReset().mockRejectedValueOnce(new Error('scope meledak'));
    mocks.finalizeRun.mockResolvedValueOnce(undefined);
    const invalidateCaches = vi.fn(async () => undefined);
    const result = await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(result.status).toBe('ERROR');
    expect(mocks.finalizeRun).toHaveBeenCalledTimes(1);
    expect(mocks.finalizeRun.mock.calls[0][2]).toMatchObject({ status: 'ERROR' });
    expect(invalidateCaches).not.toHaveBeenCalled();
  });

  it('reprocess raw yang tidak ada melempar NotFoundError', async () => {
    mocks.acquireForReprocess.mockResolvedValueOnce(null);
    const service = createKipappImportService({ prisma: {} as never, invalidateCaches: async () => undefined });
    await expect(service.reprocess('hilang')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('finalisasi dan finalisasi ERROR sama-sama gagal: tetap mengembalikan ERROR dan menginvalidasi cache', async () => {
    mocks.finalizeRun.mockRejectedValueOnce(new Error('db mati')).mockRejectedValueOnce(new Error('db masih mati'));
    const invalidateCaches = vi.fn(async () => undefined);
    const result = await createKipappImportService({ prisma: {} as never, invalidateCaches }).importPayload(input);
    expect(result.status).toBe('ERROR');
    expect(mocks.finalizeRun).toHaveBeenCalledTimes(2);
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
  });
});
