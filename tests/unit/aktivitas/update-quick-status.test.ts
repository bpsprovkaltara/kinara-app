import { describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import {
  UpdateAktivitasQuickStatusUseCase,
  type IAktivitasQuickStatusPort,
} from '@/core/use-cases/aktivitas/UpdateAktivitasQuickStatus';
import { assertErr, assertOk } from '../../utils/result-assertions';

function makePort(currentStatus: string): IAktivitasQuickStatusPort {
  return {
    findStatus: vi.fn(async () => currentStatus),
    updateStatusIfCurrent: vi.fn(async (_id, _expected, target) => ({
      id: 'aktivitas-1',
      status: target,
    })),
  };
}

describe('UpdateAktivitasQuickStatusUseCase', () => {
  it.each([
    ['TODO', 'IN_PROGRESS'],
    ['TODO', 'BLOCKED'],
    ['IN_PROGRESS', 'TODO'],
    ['IN_PROGRESS', 'BLOCKED'],
    ['BLOCKED', 'TODO'],
    ['BLOCKED', 'IN_PROGRESS'],
    ['REVISI', 'IN_PROGRESS'],
    ['REVISI', 'BLOCKED'],
  ])('allows %s -> %s', async (currentStatus, targetStatus) => {
    const port = makePort(currentStatus);
    const result = await new UpdateAktivitasQuickStatusUseCase(port).execute({
      id: 'aktivitas-1',
      status: targetStatus as 'TODO' | 'IN_PROGRESS' | 'BLOCKED',
    });

    expect(result.ok).toBe(true);
    expect(port.updateStatusIfCurrent).toHaveBeenCalledWith(
      'aktivitas-1',
      currentStatus,
      targetStatus,
    );
  });

  it('treats an identical retry as an idempotent success without writing', async () => {
    const port = makePort('BLOCKED');
    const result = await new UpdateAktivitasQuickStatusUseCase(port).execute({
      id: 'aktivitas-1',
      status: 'BLOCKED',
    });

    expect(result.ok).toBe(true);
    assertOk(result);
    expect(result.value.data).toEqual({ id: 'aktivitas-1', status: 'BLOCKED' });
    expect(port.updateStatusIfCurrent).not.toHaveBeenCalled();
  });

  it.each(['REVIEW', 'REVIEWED', 'DONE'])('rejects protected current status %s', async (status) => {
    const port = makePort(status);
    const result = await new UpdateAktivitasQuickStatusUseCase(port).execute({
      id: 'aktivitas-1',
      status: 'IN_PROGRESS',
    });

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('CONFLICT');
    expect(port.updateStatusIfCurrent).not.toHaveBeenCalled();
  });

  it('rejects REVISI -> TODO', async () => {
    const port = makePort('REVISI');
    const result = await new UpdateAktivitasQuickStatusUseCase(port).execute({
      id: 'aktivitas-1',
      status: 'TODO',
    });

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('CONFLICT');
  });

  it('returns not found when the activity does not exist', async () => {
    const port = makePort('TODO');
    mocked(port.findStatus).mockResolvedValue(null);

    const result = await new UpdateAktivitasQuickStatusUseCase(port).execute({
      id: 'missing',
      status: 'IN_PROGRESS',
    });

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
  });

  it('returns conflict when a concurrent workflow transition wins the race', async () => {
    const port = makePort('IN_PROGRESS');
    mocked(port.updateStatusIfCurrent).mockResolvedValue(null);

    const result = await new UpdateAktivitasQuickStatusUseCase(port).execute({
      id: 'aktivitas-1',
      status: 'BLOCKED',
    });

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('CONFLICT');
  });
});
