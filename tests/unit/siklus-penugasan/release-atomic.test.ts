import { describe, expect, it, vi } from 'bun:test';
import { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';
import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import { ReleaseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseSiklusPenugasan';
import { assertErr, assertOk } from '../../utils/result-assertions';

function draft() {
  return new SiklusPenugasan({
    id: 'siklus-1',
    timId: 'tim-1',
    jenis: 'MINGGUAN',
    startDate: new Date('2026-07-13'),
    endDate: new Date('2026-07-19'),
    status: 'DRAFT',
    createdAt: new Date('2026-07-12'),
    updatedAt: new Date('2026-07-12'),
  });
}

describe('atomic siklus release', () => {
  it('lets only one competing request transition DRAFT to DIRILIS', async () => {
    let stored = draft();
    const releaseDraft = vi.fn(async (_id: string, actorId: string | null) => {
      if (stored.status !== 'DRAFT') return { siklus: stored, transitioned: false };
      stored = stored.release(actorId);
      return { siklus: stored, transitioned: true };
    });
    const repo = { releaseDraft } as unknown as ISiklusPenugasanRepository;
    const useCase = new ReleaseSiklusPenugasanUseCase(repo);

    const [manual, cron] = await Promise.all([
      useCase.execute('siklus-1', 'pegawai-ketua'),
      useCase.execute('siklus-1', null),
    ]);

    expect(manual.ok).toBe(true);
    expect(cron.ok).toBe(true);
    assertOk(manual);
    assertOk(cron);
    expect([manual.value.transitioned, cron.value.transitioned].sort()).toEqual([false, true]);
    expect(releaseDraft).toHaveBeenCalledTimes(2);
  });

  it('returns not found when the atomic repository cannot find the cycle', async () => {
    const repo = {
      releaseDraft: vi.fn(async () => ({ siklus: null, transitioned: false })),
    } as unknown as ISiklusPenugasanRepository;

    const result = await new ReleaseSiklusPenugasanUseCase(repo).execute('missing', null);

    expect(result.ok).toBe(false);
    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
  });
});
