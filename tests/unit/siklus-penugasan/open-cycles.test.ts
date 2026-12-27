import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { OpenCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/OpenCyclesForActiveTims';

describe('OpenCyclesForActiveTimsUseCase', () => {
  const siklusRepo = { findOpenByTim: vi.fn(), create: vi.fn(), releaseDraft: vi.fn() };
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
    siklusRepo.releaseDraft.mockImplementation(async (id: string) => ({ siklus: { id }, transitioned: true }));
  });

  it('default MINGGUAN membuka minggu WITA, langsung merilis, dan memberi tahu ketua', async () => {
    // Sabtu 26 Des 2026 16.30 UTC = Minggu 27 Des 00.30 WITA
    const now = new Date('2026-12-26T16:30:00Z');
    const result = await useCase().execute('MINGGUAN', now);
    expect(result).toEqual({ ok: true, value: { opened: 2, skipped: 0 } });
    expect(timRepo.findAll).toHaveBeenCalledWith({ isActive: true, limit: 10_000 });
    const [first, second] = siklusRepo.create.mock.calls.map(([dto]) => dto);
    expect(first).toMatchObject({ timId: 't1', periodeKinerjaId: 'pk1', jenis: 'MINGGUAN', releaseDeadline: null });
    expect(first.startDate.toISOString()).toBe('2026-12-27T00:00:00.000Z');
    expect(first.endDate.toISOString()).toBe('2027-01-02T00:00:00.000Z');
    expect(second.periodeKinerjaId).toBeNull();
    // Rilis sistem tanpa aktor pegawai
    expect(siklusRepo.releaseDraft).toHaveBeenCalledWith('s', null);
    expect(notifications.notifyTimKetua).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({ title: 'Minggu baru sudah dimulai', link: '/delegasi-tugas', message: expect.stringContaining('27 Des–2 Jan') }),
    );
  });

  it('MINGGUAN merilis siklus DRAFT minggu ini yang sudah ada tanpa membuat baru', async () => {
    siklusRepo.findOpenByTim.mockImplementation(async (timId: string) =>
      timId === 't1' ? { id: 'draft-1', status: 'DRAFT' } : { id: 'jalan-2', status: 'DIRILIS' },
    );
    const result = await useCase().execute('MINGGUAN', new Date('2026-12-23T02:00:00Z'));
    expect(result).toEqual({ ok: true, value: { opened: 0, skipped: 2 } });
    expect(siklusRepo.create).not.toHaveBeenCalled();
    expect(siklusRepo.releaseDraft).toHaveBeenCalledTimes(1);
    expect(siklusRepo.releaseDraft).toHaveBeenCalledWith('draft-1', null);
    expect(notifications.notifyTimKetua).not.toHaveBeenCalled();
  });

  it('BULANAN melewati tim yang sudah punya siklus terbuka', async () => {
    siklusRepo.findOpenByTim.mockImplementation(async (timId: string) => (timId === 't1' ? { id: 'lama' } : null));
    const result = await useCase().execute('BULANAN');
    expect(result).toEqual({ ok: true, value: { opened: 1, skipped: 1 } });
    expect(siklusRepo.create).toHaveBeenCalledTimes(1);
    expect(siklusRepo.create.mock.calls[0][0]).toMatchObject({ timId: 't2', jenis: 'BULANAN' });
    // Siklus bulanan tetap DRAFT dan ketua diminta merilis
    expect(siklusRepo.releaseDraft).not.toHaveBeenCalled();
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
