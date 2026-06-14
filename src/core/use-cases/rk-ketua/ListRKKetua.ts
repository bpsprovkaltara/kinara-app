/**
 * Modul: Use case: ListRKKetua
 * Tanggung jawab: Operasi bisnis List RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, RKKetuaFilters } from '../../repositories/IRKKetuaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListRKKetuaRequest {
  filters?: RKKetuaFilters;
}


/** Use case: ListRKKetuaUseCase. */
export class ListRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListRKKetuaRequest = {}) {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false };
      const data = await this.rkKetuaRepository.findAll(filters);
      const total = await this.rkKetuaRepository.count(filters);
      return ok({ data, total });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to list rk ketua'));
    }
  }
}
