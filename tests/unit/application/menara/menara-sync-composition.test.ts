import { afterEach, beforeEach, describe, expect, it, vi, setSystemTime } from 'bun:test';
import { hoisted } from '../../../utils/bun-compat';

const db = hoisted(() => ({
  menaraSyncState: { findUnique: vi.fn() },
  tx: { unitKerja: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() } },
}));
vi.mock('@/infrastructure/database/prisma/client', () => ({
  prisma: { menaraSyncState: db.menaraSyncState, $transaction: (fn: (tx: unknown) => unknown) => fn(db.tx) },
}));

import { getMenaraSyncStatus, saveMenaraUnitMappings } from '@/application/composition/menara-sync';

const NOW = new Date('2026-11-02T10:00:00Z');

describe('composition Menara sync', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); setSystemTime(NOW); });
  afterEach(() => { vi.useRealTimers(); delete process.env.MENARA_READ_ONLY; });

  it('tanpa state: IDLE, stale, dan readOnly hanya untuk literal "true"', async () => {
    db.menaraSyncState.findUnique.mockResolvedValue(null);
    process.env.MENARA_READ_ONLY = 'true';
    expect(await getMenaraSyncStatus()).toMatchObject({ status: 'IDLE', cursor: null, isStale: true, readOnly: true });
    process.env.MENARA_READ_ONLY = 'TRUE';
    expect((await getMenaraSyncStatus()).readOnly).toBe(false);
  });

  it('cursor BigInt menjadi string; sukses < 30 menit tidak stale', async () => {
    db.menaraSyncState.findUnique.mockResolvedValueOnce({ status: 'SUCCESS', mode: 'incremental', cursor: 42n, lastSuccessAt: new Date(NOW.getTime() - 29 * 60_000) });
    expect(await getMenaraSyncStatus()).toMatchObject({ status: 'SUCCESS', cursor: '42', isStale: false });
  });

  it('sukses > 30 menit atau belum pernah sukses → stale; cursor null tetap null', async () => {
    db.menaraSyncState.findUnique.mockResolvedValueOnce({ status: 'SUCCESS', cursor: null, lastSuccessAt: new Date(NOW.getTime() - 31 * 60_000) });
    expect(await getMenaraSyncStatus()).toMatchObject({ cursor: null, isStale: true });
    db.menaraSyncState.findUnique.mockResolvedValueOnce({ status: 'FAILED', cursor: 1n, lastSuccessAt: null });
    expect((await getMenaraSyncStatus()).isStale).toBe(true);
  });

  it('unit target hilang → UNIT_KERJA_NOT_FOUND tanpa menulis', async () => {
    db.tx.unitKerja.findMany.mockResolvedValueOnce([{ id: 'u1' }]);
    await expect(saveMenaraUnitMappings([
      { menaraUnitKerjaId: 'm1', unitKerjaId: 'u1' },
      { menaraUnitKerjaId: 'm2', unitKerjaId: 'u2' },
    ])).rejects.toThrow('UNIT_KERJA_NOT_FOUND');
    expect(db.tx.unitKerja.update).not.toHaveBeenCalled();
  });

  it('melepas mapping lama sebelum memasang yang baru', async () => {
    db.tx.unitKerja.findMany.mockResolvedValueOnce([{ id: 'u1' }]);
    expect(await saveMenaraUnitMappings([{ menaraUnitKerjaId: 'm1', unitKerjaId: 'u1' }])).toEqual({ mapped: 1 });
    expect(db.tx.unitKerja.updateMany).toHaveBeenCalledWith({ where: { menaraUnitKerjaId: 'm1', id: { not: 'u1' } }, data: { menaraUnitKerjaId: null } });
    expect(db.tx.unitKerja.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { menaraUnitKerjaId: 'm1' } });
  });
});
