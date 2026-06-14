/**
 * Modul: Use case: ListBahan
 * Tanggung jawab: Operasi bisnis List Bahan pada domain bahan.
 */

import { IBahanRepository, BahanFilters } from '../../repositories/IBahanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListBahanUseCase. */
export class ListBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: BahanFilters = {}) {
    try {
      const [data, total] = await Promise.all([
        this.repo.findAll(filters),
        this.repo.count(filters),
      ]);
      return ok({ data, total });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}