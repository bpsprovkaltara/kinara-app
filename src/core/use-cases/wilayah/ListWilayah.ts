/**
 * Modul: Use case: ListWilayah
 * Tanggung jawab: Operasi bisnis List Wilayah pada domain wilayah.
 */

import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListWilayahUseCase. */
export class ListWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: WilayahFilters = {}) {
    try {
      const [data, total] = await Promise.all([this.repo.findAll(filters), this.repo.count(filters)]);
      return ok({ data, total });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
