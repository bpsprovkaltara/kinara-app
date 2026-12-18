import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { OpenCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/OpenCyclesForActiveTims';

describe('OpenCyclesForActiveTimsUseCase', () => {
  const siklusRepo = { findOpenByTim: vi.fn(), create: vi.fn() };
  const timRepo = { findAll: vi.fn() };
  const notifications = { notifyTimKetua: vi.fn() };
  const useCase = () => new OpenCyclesForActiveTimsUseCase(siklusRepo as never, timRepo as never, notifications as never);

  beforeEach(() => {
    vi.clearAllMocks();
    timRepo.findAll.mockResolvedValue([
      { id: 't1', name: 'Tim A', periodeId: 'pk1' },
      { id: 't2', name: 'Tim B', periodeId: undefined },
    ]);
    siklusRepo.findOpenByTim.mockResolvedValue(null);
    siklusRepo.create.mockResolvedValue({ id: 's' });
  });

  it('default MINGGUAN membuka siklus tiap tim aktif dan memberi tahu ketua', async () => {
    const result = await useCase().execute();
    expect(result).toEqual({ ok: true, value: { opened: 2, skipped: 0 } });
    expect(timRepo.findAll).toHaveBeenCalledWith({ isActive: true, limit: 10_000 });
    const [first, second] = siklusRepo.create.mock.calls.map(([dto]) => dto);
    expect(first).toMatchObject({ timId: 't1', periodeKinerjaId: 'pk1', jenis: 'MINGGUAN' });
    expect(second.periodeKinerjaId).toBeNull();
    // Batas rilis mingguan: H+1 dari awal siklus pukul 10.00.
    expect((first.releaseDeadline.getTime() - first.startDate.getTime()) / 86_400_000).toBeGreaterThanOrEqual(1);
    expect(first.releaseDeadline.getHours()).toBe(10);
    expect(notifications.notifyTimKetua).toHaveBeenCalledWith('t1', expect.objectContaining({ message: expect.stringContaining('mingguan') }));
  });

  it('BULANAN melewati tim yang sudah punya siklus terbuka', async () => {
    siklusRepo.findOpenByTim.mockImplementation(async (timId: string) => (timId === 't1' ? { id: 'lama' } : null));
    const result = await useCase().execute('BULANAN');
    expect(result).toEqual({ ok: true, value: { opened: 1, skipped: 1 } });
    expect(siklusRepo.create).toHaveBeenCalledTimes(1);
    expect(siklusRepo.create.mock.calls[0][0]).toMatchObject({ timId: 't2', jenis: 'BULANAN' });
    expect(notifications.notifyTimKetua).toHaveBeenCalledWith('t2', expect.objectContaining({ message: expect.stringContaining('bulanan') }));
  });

  it('hanya membuka siklus untuk tim aktif', async () => {
    await useCase().execute();
    expect(timRepo.findAll).toHaveBeenCalledWith({ isActive: true, limit: 10_000 });
  });

  it('kegagalan create tidak dihitung terbuka dan tidak memberi notifikasi', async () => {
    siklusRepo.create.mockRejectedValue(new Error('db'));
    const result = await useCase().execute('MINGGUAN');
    expect(result).toEqual({ ok: true, value: { opened: 0, skipped: 0 } });
    expect(notifications.notifyTimKetua).not.toHaveBeenCalled();
  });
});
