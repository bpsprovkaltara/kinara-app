import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { UpdatePegawaiUseCase } from '@/core/use-cases/pegawai/UpdatePegawai';

describe('UpdatePegawaiUseCase', () => {
  const repo = { findById: vi.fn(), nipBpsExists: vi.fn(), emailExists: vi.fn(), update: vi.fn() };
  const run = (data: Record<string, unknown>) => new UpdatePegawaiUseCase(repo as never).execute({ id: 'p1', data: data as never });
  const errorOf = async (data: Record<string, unknown>) => {
    const result = await run(data);
    if (result.ok) throw new Error('expected err');
    return result.error;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repo.findById.mockResolvedValue({ isDeleted: false, nipBps: '340000001', email: 'lama@test.local' });
    repo.nipBpsExists.mockResolvedValue(false);
    repo.emailExists.mockResolvedValue(false);
    repo.update.mockResolvedValue({ id: 'p1' });
  });

  it('pegawai tidak ada → NOT_FOUND; sudah dihapus → ditolak tanpa update', async () => {
    repo.findById.mockResolvedValueOnce(null);
    expect((await errorOf({})).code).toBe('NOT_FOUND');
    repo.findById.mockResolvedValueOnce({ isDeleted: true });
    expect((await errorOf({})).message).toBe('Tidak dapat mengubah pegawai yang sudah dihapus');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('NIP BPS atau email baru yang sudah dipakai ditolak', async () => {
    repo.nipBpsExists.mockResolvedValueOnce(true);
    expect((await errorOf({ nipBps: '340000002' })).message).toBe('NIP BPS sudah terdaftar');
    expect(repo.nipBpsExists).toHaveBeenCalledWith('340000002', 'p1');
    repo.emailExists.mockResolvedValueOnce(true);
    expect((await errorOf({ email: 'baru@test.local' })).message).toBe('Email sudah terdaftar');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('nilai sama atau unik tidak memblokir update', async () => {
    expect((await run({ nipBps: '340000001', email: 'lama@test.local' })).ok).toBe(true);
    expect(repo.nipBpsExists).not.toHaveBeenCalled();
    expect(repo.emailExists).not.toHaveBeenCalled();
    const result = await run({ nipBps: '340000003', email: 'unik@test.local' });
    expect(result).toEqual({ ok: true, value: { pegawai: { id: 'p1' } } });
  });

  it('error repository dibungkus sebagai error tak terduga', async () => {
    repo.update.mockRejectedValueOnce(new Error('db down'));
    expect((await run({})).ok).toBe(false);
  });
});
