import { describe, expect, it, vi } from 'bun:test';
import { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';
import { CloseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CloseSiklusPenugasan';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';

function makeReleasedSiklus(): SiklusPenugasan {
  return new SiklusPenugasan({
    id: 'siklus-1',
    timId: 'tim-1',
    jenis: 'MINGGUAN',
    startDate: new Date('2026-06-01'),
    endDate: new Date('2026-06-07'),
    status: 'DIRILIS',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe('CloseSiklusPenugasanUseCase', () => {
  it('memakai operasi close + carry-over atomik bila repository mendukungnya', async () => {
    const siklus = makeReleasedSiklus();
    const atomicClose = vi.fn(async () => ({
      siklus,
      carryOverCount: 2,
      incompleteCount: 2,
    }));
    const siklusRepo = {
      closeWithCarryOver: atomicClose,
      findById: vi.fn(),
      save: vi.fn(),
    } as unknown as ISiklusPenugasanRepository;
    const aktivitasRepo = {
      findIncompleteBySiklus: vi.fn(),
      carryOverToSiklus: vi.fn(),
    } as unknown as IAktivitasRepository;

    const result = await new CloseSiklusPenugasanUseCase(
      siklusRepo,
      aktivitasRepo,
    ).execute('siklus-1', 'catatan');

    expect(result.ok).toBe(true);
    expect(result.value.carryOverCount).toBe(2);
    expect(atomicClose).toHaveBeenCalledWith('siklus-1', 'catatan');
    expect(siklusRepo.findById).not.toHaveBeenCalled();
    expect(aktivitasRepo.carryOverToSiklus).not.toHaveBeenCalled();
  });
});
