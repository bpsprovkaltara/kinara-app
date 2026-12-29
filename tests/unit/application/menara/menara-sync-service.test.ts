import { describe, expect, it, vi } from 'bun:test';
import { MenaraSyncService } from '@/application/services/menara-sync-service';
import type { IMenaraSyncRepository } from '@/core/repositories/IMenaraSyncRepository';

const repo = (overrides: Partial<IMenaraSyncRepository> = {}): IMenaraSyncRepository => ({
  acquireLease: vi.fn().mockResolvedValue({ token: 'lease', cursor: '4' }),
  renewLease: vi.fn().mockResolvedValue(undefined), applyIncrementalPage: vi.fn().mockResolvedValue({ created: 0, adopted: 0, updated: 1, deactivated: 0, unchanged: 0, unknownTombstones: 0, conflicts: 0 }),
  inspectSnapshot: vi.fn().mockResolvedValue({ unmatchedUnits: [], identityConflicts: [] }), applySnapshotPage: vi.fn().mockResolvedValue({ created: 0, adopted: 0, updated: 0, deactivated: 0, unchanged: 0, unknownTombstones: 0, conflicts: 0 }),
  reconcileSnapshot: vi.fn().mockResolvedValue(0), complete: vi.fn().mockResolvedValue(undefined), fail: vi.fn().mockResolvedValue(undefined), ...overrides,
});

describe('MenaraSyncService', () => {
  it('menolak incremental sebelum initial snapshot', async () => {
    const repository = repo({ acquireLease: vi.fn().mockResolvedValue({ token: 'lease', cursor: null }) });
    const service = new MenaraSyncService(repository, { getChanges: vi.fn(), getSnapshotPage: vi.fn() });
    await expect(service.runIncremental()).rejects.toMatchObject({ code: 'INITIAL_SNAPSHOT_REQUIRED' });
    expect(repository.fail).toHaveBeenCalled();
  });

  it('menerapkan dan meng-commit cursor per halaman', async () => {
    const repository = repo();
    const client = { getSnapshotPage: vi.fn(), getChanges: vi.fn()
      .mockResolvedValueOnce({ changes: [{ cursor: '5' }], nextCursor: '5', hasMore: true })
      .mockResolvedValueOnce({ changes: [{ cursor: '6' }], nextCursor: '6', hasMore: false }) };
    const result = await new MenaraSyncService(repository, client as never).runIncremental();
    expect(repository.applyIncrementalPage).toHaveBeenNthCalledWith(2, 'lease', expect.any(Array), '6');
    expect(result.toCursor).toBe('6'); expect(result.pages).toBe(2);
  });

  it('tidak mempublikasikan cursor drain snapshot sebelum complete', async () => {
    const repository = repo();
    const client = { getSnapshotPage: vi.fn().mockResolvedValue({ pegawai: [], snapshotCursor: '8', nextAfterId: null, hasMore: false }), getChanges: vi.fn().mockResolvedValue({ changes: [], nextCursor: '8', hasMore: false }) };
    await new MenaraSyncService(repository, client as never).runSnapshot({ dryRun: false });
    expect(repository.applyIncrementalPage).toHaveBeenCalledWith('lease', [], '8', { publishCursor: false });
    expect(repository.complete).toHaveBeenCalledWith('lease', expect.objectContaining({ cursor: '8' }));
  });

  it('dry-run snapshot memvalidasi semua halaman tanpa menulis atau memajukan cursor', async () => {
    const repository = repo();
    const client = { getChanges: vi.fn(), getSnapshotPage: vi.fn()
      .mockResolvedValueOnce({ pegawai: [{ id: 'a' }], snapshotCursor: '8', nextAfterId: 'a', hasMore: true })
      .mockResolvedValueOnce({ pegawai: [{ id: 'b' }], snapshotCursor: '8', nextAfterId: null, hasMore: false }) };
    const result = await new MenaraSyncService(repository, client as never).runSnapshot({ dryRun: true });
    expect(repository.inspectSnapshot).toHaveBeenCalledTimes(2);
    expect(repository.applySnapshotPage).not.toHaveBeenCalled();
    expect(repository.complete).toHaveBeenCalledWith('lease', expect.objectContaining({ cursor: undefined }));
    expect(result.dryRun).toBe(true);
  });

  it('dry-run menemukan konflik NIP dan email yang melintasi halaman snapshot', async () => {
    const repository = repo();
    const first = { id: 'a', nip: '199001012020011001', email: 'same@test.id' };
    const second = { id: 'b', nip: first.nip, email: first.email };
    const client = { getChanges: vi.fn(), getSnapshotPage: vi.fn()
      .mockResolvedValueOnce({ pegawai: [first], snapshotCursor: '8', nextAfterId: 'a', hasMore: true })
      .mockResolvedValueOnce({ pegawai: [second], snapshotCursor: '8', nextAfterId: null, hasMore: false }) };
    const result = await new MenaraSyncService(repository, client as never).runSnapshot({ dryRun: true });
    expect(result.identityConflicts).toHaveLength(2);
    expect(result.emailConflicts).toEqual(['same@test.id']);
    expect(repository.applySnapshotPage).not.toHaveBeenCalled();
  });
});
