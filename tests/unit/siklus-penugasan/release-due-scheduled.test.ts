/**
 * Unit tests: ReleaseDueScheduledCyclesUseCase
 * Hanya siklus DRAFT dengan scheduledReleaseAt <= now yang dirilis.
 *
 * Menggunakan mock repository agar tidak memerlukan koneksi DB nyata.
 */

import { describe, it, expect, vi } from 'bun:test';
import { ReleaseDueScheduledCyclesUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseDueScheduledCycles';
import { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';
import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';

/** Buat entity SiklusPenugasan stub dengan status DRAFT & scheduledReleaseAt. */
function makeDraftSiklus(id: string, scheduledReleaseAt: Date | null = null): SiklusPenugasan {
  return new SiklusPenugasan({
    id,
    timId: 'tim-1',
    jenis: 'MINGGUAN',
    startDate: new Date('2026-06-07'),
    endDate: new Date('2026-06-13'),
    status: 'DRAFT',
    scheduledReleaseAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

/** Mock minimal ISiklusPenugasanRepository. */
function makeMockRepo(
  dueList: SiklusPenugasan[],
): ISiklusPenugasanRepository {
  const stored = new Map<string, SiklusPenugasan>(dueList.map((s) => [s.id, s]));

  return {
    create: vi.fn(),
    findById: vi.fn(async (id) => stored.get(id) ?? null),
    findAll: vi.fn(),
    findOpenByTim: vi.fn(),
    save: vi.fn(async (entity: SiklusPenugasan) => {
      stored.set(entity.id, entity);
      return entity;
    }),
    count: vi.fn(),
    findNextSiklus: vi.fn(async () => null),
    findDueScheduled: vi.fn(async () => dueList),
    findEndedOpenCycles: vi.fn(async () => []),
    releaseDraft: vi.fn(async (id, releasedById) => {
      const current = stored.get(id);
      if (!current) return { siklus: null, transitioned: false };
      if (current.status !== 'DRAFT') return { siklus: current, transitioned: false };
      const released = current.release(releasedById);
      stored.set(id, released);
      return { siklus: released, transitioned: true };
    }),
  } as unknown as ISiklusPenugasanRepository;
}

describe('ReleaseDueScheduledCyclesUseCase', () => {
  it('merilis semua siklus DRAFT yang scheduledReleaseAt <= now', async () => {
    const now = new Date('2026-06-08T08:00:00Z');
    // Siklus yang jadwalnya sudah lewat
    const s1 = makeDraftSiklus('siklus-1', new Date('2026-06-08T07:00:00Z'));
    const s2 = makeDraftSiklus('siklus-2', new Date('2026-06-08T07:30:00Z'));

    const repo = makeMockRepo([s1, s2]);
    const useCase = new ReleaseDueScheduledCyclesUseCase(repo);
    const result = await useCase.execute(now);

    expect(result.ok).toBe(true);
    expect(result.value.total).toBe(2);
    expect(result.value.released).toBe(2);
    expect(result.value.releasedIds).toEqual(['siklus-1', 'siklus-2']);
    expect(result.value.errors.length).toBe(0);
    // Setelah dirilis, siklus harus statusnya DIRILIS dan scheduledReleaseAt dikosongkan
    const saved1 = await repo.findById('siklus-1');
    expect(saved1?.status).toBe('DIRILIS');
    expect(saved1?.scheduledReleaseAt).toBeNull();
    expect(saved1?.toJSON().releasedById).toBeNull();
  });

  it('tidak merilis siklus yang scheduledReleaseAt belum tiba', async () => {
    // findDueScheduled mengembalikan list kosong — berarti tidak ada yang due
    const repo = makeMockRepo([]);
    const useCase = new ReleaseDueScheduledCyclesUseCase(repo);
    const result = await useCase.execute(new Date());

    expect(result.value.released).toBe(0);
    expect(result.value.total).toBe(0);
  });

  it('melewati siklus yang kalah race tanpa menganggapnya error', async () => {
    // Siklus tanpa scheduledReleaseAt (sudah DIRILIS atau tidak bisa dirilis)
    const already = new SiklusPenugasan({
      id: 'released-siklus',
      timId: 'tim-1',
      jenis: 'MINGGUAN',
      startDate: new Date('2026-06-07'),
      endDate: new Date('2026-06-13'),
      status: 'DIRILIS', // sudah dirilis, tidak bisa dirilis lagi
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const repo = makeMockRepo([already]);
    // Override findDueScheduled untuk mengembalikan siklus yang sudah DIRILIS
    (repo.findDueScheduled as ReturnType<typeof vi.fn>).mockResolvedValue([already]);

    const useCase = new ReleaseDueScheduledCyclesUseCase(repo);
    const result = await useCase.execute(new Date());

    expect(result.value.released).toBe(0);
    expect(result.value.releasedIds).toEqual([]);
    expect(result.value.errors.length).toBe(0);
  });
});
