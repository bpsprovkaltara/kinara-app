/**
 * Modul: Use case: UpdateBahan
 * Tanggung jawab: Operasi bisnis Update Bahan pada domain bahan.
 */

import { IBahanRepository, UpdateBahanDTO } from '../../repositories/IBahanRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: UpdateBahanUseCase. */
export class UpdateBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string, data: UpdateBahanDTO, pegawaiId?: string | null) {
    try {
      const bahan = await this.repo.update(id, data, pegawaiId);
      return ok({ bahan });
    } catch (e) {
      return err(e instanceof DomainError ? e : unexpectedDomainError(e, 'Failed'));
    }
  }
}