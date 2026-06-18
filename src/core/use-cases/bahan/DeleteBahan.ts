/**
 * Modul: Use case: DeleteBahan
 * Tanggung jawab: Operasi bisnis Delete Bahan pada domain bahan.
 */

import { IBahanRepository } from '../../repositories/IBahanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: DeleteBahanUseCase. */
export class DeleteBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      await this.repo.softDelete(id);
      return ok({});
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}