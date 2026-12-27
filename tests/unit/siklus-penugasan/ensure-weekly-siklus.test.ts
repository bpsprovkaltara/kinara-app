/**
 * Unit tests: EnsureWeeklySiklus — cadangan penjadwal saat ketua mendelegasikan.
 */

import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { EnsureWeeklySiklusUseCase } from '@/core/use-cases/siklus-penugasan/EnsureWeeklySiklus';
import { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';

function siklus(id: string, start: string, end: string, status: string, timId = 't1') {
  return new SiklusPenugasan({
    id,
    timId,
    jenis: 'MINGGUAN',
    startDate: new Date(`${start}T00:00:00Z`),
    endDate: new Date(`${end}T00:00:00Z`),
    status,
    createdAt: new Date(),
    updatedAt: new Date(),
    tim: { id: timId, name: 'Tim A', isActive: true },
  });
}

describe('EnsureWeeklySiklusUseCase', () => {
  const siklusRepo = {
    findOpenByTim: vi.fn(),
    findAll: vi.fn(),
    create: vi.fn(),
    releaseDraft: vi.fn(),
    findEndedOpenCycles: vi.fn(),
    closeWithCarryOver: vi.fn(),
  };
  const timRepo = { findById: vi.fn() };
  const aktivitasRepo = { findNonDoneInSiklus: vi.fn(), update: vi.fn() };
  const useCase = () =>
    new EnsureWeeklySiklusUseCase(siklusRepo as never, timRepo as never, aktivitasRepo as never);

  // Jumat 25 Des 2026 09.00 WITA
  const now = new Date('2026-12-25T01:00:00Z');

  beforeEach(() => {
    vi.clearAllMocks();
    timRepo.findById.mockResolvedValue({ id: 't1', isActive: true, periodeId: 'pk1' });
    siklusRepo.findOpenByTim.mockResolvedValue(null);
    siklusRepo.findAll.mockResolvedValue([]);
    siklusRepo.findEndedOpenCycles.mockResolvedValue([]);
    siklusRepo.create.mockImplementation(async (dto: { startDate: Date; endDate: Date }) =>
      siklus('baru', toIso(dto.startDate), toIso(dto.endDate), 'DRAFT'),
    );
    siklusRepo.releaseDraft.mockImplementation(async (id: string) => ({
      siklus: siklus(id, '2026-12-20', '2026-12-26', 'DIRILIS'),
      transitioned: true,
    }));
    aktivitasRepo.findNonDoneInSiklus.mockResolvedValue([]);
    siklusRepo.closeWithCarryOver.mockImplementation(async (id: string) => ({
      siklus: siklus(id, '2026-12-13', '2026-12-19', 'DITUTUP'),
      carryOverCount: 0,
      incompleteCount: 0,
    }));
  });

  const toIso = (d: Date) => d.toISOString().slice(0, 10);

  it('membuat dan merilis siklus minggu ini (Minggu–Sabtu WITA) bila belum ada', async () => {
    const result = await useCase().execute({ timId: 't1', now });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const dto = siklusRepo.create.mock.calls[0][0];
    expect(toIso(dto.startDate)).toBe('2026-12-20');
    expect(toIso(dto.endDate)).toBe('2026-12-26');
    expect(dto).toMatchObject({ timId: 't1', jenis: 'MINGGUAN', periodeKinerjaId: 'pk1' });
    expect(siklusRepo.releaseDraft).toHaveBeenCalledWith('baru', null);
    expect(result.value.created).toBe(true);
    expect(result.value.siklus.status).toBe('DIRILIS');
  });

  it('minggu DEPAN memakai minggu berikutnya walau lintas bulan', async () => {
    await useCase().execute({ timId: 't1', minggu: 'DEPAN', now });
    const dto = siklusRepo.create.mock.calls[0][0];
    expect(toIso(dto.startDate)).toBe('2026-12-27');
    expect(toIso(dto.endDate)).toBe('2027-01-02');
  });

  it('memakai siklus yang sudah dirilis tanpa membuat atau merilis ulang', async () => {
    siklusRepo.findOpenByTim.mockResolvedValue(siklus('ada', '2026-12-20', '2026-12-26', 'DIRILIS'));
    const result = await useCase().execute({ timId: 't1', now });
    expect(result.ok && result.value.siklus.id).toBe('ada');
    expect(result.ok && result.value.created).toBe(false);
    expect(siklusRepo.create).not.toHaveBeenCalled();
    expect(siklusRepo.releaseDraft).not.toHaveBeenCalled();
  });

  it('merilis siklus DRAFT yang sudah ada', async () => {
    siklusRepo.findOpenByTim.mockResolvedValue(siklus('draft', '2026-12-20', '2026-12-26', 'DRAFT'));
    await useCase().execute({ timId: 't1', now });
    expect(siklusRepo.releaseDraft).toHaveBeenCalledWith('draft', null);
  });

  it('menutup dulu siklus lama tim yang sudah lewat, termasuk DRAFT', async () => {
    const lama = siklus('lama', '2026-12-13', '2026-12-19', 'DRAFT');
    siklusRepo.findEndedOpenCycles.mockResolvedValueOnce([lama]).mockResolvedValue([]);
    const result = await useCase().execute({ timId: 't1', now });
    expect(siklusRepo.findEndedOpenCycles).toHaveBeenCalledWith(
      new Date('2026-12-25T00:00:00Z'),
      't1',
    );
    // DRAFT dirilis tanpa aktor sebelum ditutup
    expect(siklusRepo.releaseDraft).toHaveBeenCalledWith('lama', null);
    expect(siklusRepo.closeWithCarryOver).toHaveBeenCalledWith('lama', 'Otomatis ditutup oleh sistem');
    expect(result.ok && result.value.closedCount).toBe(1);
  });

  it('closeEnded: false tidak menyentuh siklus lama', async () => {
    await useCase().execute({ timId: 't1', now, closeEnded: false });
    expect(siklusRepo.findEndedOpenCycles).not.toHaveBeenCalled();
  });

  it('menolak bila minggu itu sudah ditutup', async () => {
    siklusRepo.findAll.mockResolvedValue([siklus('tutup', '2026-12-20', '2026-12-26', 'DITUTUP')]);
    const result = await useCase().execute({ timId: 't1', now });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('CONFLICT');
    expect(siklusRepo.create).not.toHaveBeenCalled();
  });

  it('menolak tim yang tidak ada atau tidak aktif', async () => {
    timRepo.findById.mockResolvedValueOnce(null);
    const missing = await useCase().execute({ timId: 't1', now });
    expect(!missing.ok && missing.error.code).toBe('NOT_FOUND');

    timRepo.findById.mockResolvedValueOnce({ id: 't1', isActive: false });
    const inactive = await useCase().execute({ timId: 't1', now });
    expect(inactive.ok).toBe(false);
    expect(siklusRepo.create).not.toHaveBeenCalled();
  });

  it('permintaan bersamaan: bila create gagal, ambil siklus yang baru dibuat pihak lain', async () => {
    // Panggilan: cek awal, cek di CreateSiklus, lalu ambil ulang setelah create gagal
    siklusRepo.findOpenByTim
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(siklus('lain', '2026-12-20', '2026-12-26', 'DIRILIS'));
    siklusRepo.create.mockRejectedValue(new Error('unique violation'));
    const result = await useCase().execute({ timId: 't1', now });
    expect(result.ok && result.value.siklus.id).toBe('lain');
  });
});
