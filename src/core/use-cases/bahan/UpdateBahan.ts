/**
 * Modul: Use case: UpdateBahan
 * Tanggung jawab: Operasi bisnis Update Bahan pada domain bahan.
 */

import { IBahanRepository, UpdateBahanDTO } from '../../repositories/IBahanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: UpdateBahanUseCase. */
export class UpdateBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string, data: UpdateBahanDTO) {
    try {
      const bahan = await this.repo.update(id, data);
      return ok({ bahan });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}