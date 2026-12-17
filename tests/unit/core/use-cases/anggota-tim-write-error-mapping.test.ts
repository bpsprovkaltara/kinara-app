/**
 * Ubah peran, ubah status, dan keluarkan anggota mempertahankan kode
 * DomainError dari repository (issue #58). Repository menolak penulisan pada
 * tim yang terhapus/sedang dihapus dengan `NotFoundError`; use case tidak boleh
 * membungkusnya menjadi APPLICATION_ERROR (HTTP 500).
 */
import { describe, expect, it } from 'bun:test';
import { UpdateAnggotaTimUseCase } from '@/core/use-cases/tim/UpdateAnggotaTim';
import { UpdateAnggotaTimStatusUseCase } from '@/core/use-cases/tim/UpdateAnggotaTimStatus';
import { RemoveAnggotaTimUseCase } from '@/core/use-cases/tim/RemoveAnggotaTim';
import { NotFoundError } from '@/core/errors/domain-error';
import { assertErr } from '../../../utils/result-assertions';

const aktif = { id: 'a-1', timId: 'tim-1', pegawaiId: 'peg-1', isDeleted: false };
const tolak = async () => { throw new NotFoundError('Tim tidak ditemukan'); };
const gagalTakTerduga = async () => { throw new Error('koneksi putus'); };

const request = { id: 'a-1', status: 'TIDAK_AKTIF' as const, statusDiubahOlehId: 'p', actorUserId: 'u' };

describe.each([
  ['UpdateAnggotaTim', (fail: () => Promise<unknown>) =>
    new UpdateAnggotaTimUseCase({ findById: async () => aktif, update: fail } as never, {} as never).execute({ id: 'a-1', isKetua: false })],
  ['UpdateAnggotaTimStatus', (fail: () => Promise<unknown>) =>
    new UpdateAnggotaTimStatusUseCase({ findByIdIncludingDeleted: async () => aktif, updateStatus: fail } as never).execute(request)],
  ['RemoveAnggotaTim', (fail: () => Promise<unknown>) =>
    new RemoveAnggotaTimUseCase({ findById: async () => aktif, softDelete: fail } as never).execute({ id: 'a-1' })],
])('%s: pemetaan error repository', (_name, run) => {
  it('NotFoundError dari repository tetap NOT_FOUND', async () => {
    const result = await run(tolak);

    assertErr(result);
    expect(result.error.code).toBe('NOT_FOUND');
  });

  it('error tak terduga (bukan DomainError) tetap APPLICATION_ERROR', async () => {
    const result = await run(gagalTakTerduga);

    assertErr(result);
    expect(result.error.code).toBe('APPLICATION_ERROR');
  });
});
