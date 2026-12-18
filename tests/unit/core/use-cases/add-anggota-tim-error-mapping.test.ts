/**
 * AddAnggotaTim mempertahankan kode DomainError dari repository (issue #58,
 * review independen). Repository menolak tambah anggota pada tim yang
 * terhapus/tidak ada dengan `NotFoundError` (balapan dengan hapus tim); use
 * case tidak boleh membungkusnya menjadi APPLICATION_ERROR (HTTP 500).
 */
import { describe, expect, it } from 'bun:test';
import { AddAnggotaTimUseCase } from '@/core/use-cases/tim/AddAnggotaTim';
import { ConflictError, NotFoundError } from '@/core/errors/domain-error';
import { assertErr } from '../../../utils/result-assertions';

function useCaseWithCreate(create: () => Promise<unknown>) {
  const anggotaRepo = { findByTimAndPegawai: async () => null, create } as never;
  return new AddAnggotaTimUseCase(anggotaRepo, {} as never);
}

describe('AddAnggotaTimUseCase: pemetaan error repository', () => {
  it('NotFoundError dari repository tetap NOT_FOUND', async () => {
    const result = await useCaseWithCreate(async () => { throw new NotFoundError('Tim tidak ditemukan'); })
      .execute({ timId: 'tim-1', pegawaiId: 'peg-1' });

    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
  });

  it('DomainError lain (ConflictError) juga dipertahankan, bukan dibungkus', async () => {
    const result = await useCaseWithCreate(async () => { throw new ConflictError('bentrok'); })
      .execute({ timId: 'tim-1', pegawaiId: 'peg-1' });

    assertErr(result);
    expect(result.error.code).toBe('CONFLICT');
  });

  it('error tak terduga (bukan DomainError) tetap APPLICATION_ERROR', async () => {
    const result = await useCaseWithCreate(async () => { throw new Error('koneksi putus'); })
      .execute({ timId: 'tim-1', pegawaiId: 'peg-1' });

    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
