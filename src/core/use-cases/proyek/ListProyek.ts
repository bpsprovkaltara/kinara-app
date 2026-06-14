/**
 * Modul: Use case: ListProyek
 * Tanggung jawab: Operasi bisnis List Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository, ProyekFilters } from '../../repositories/IProyekRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListProyekRequest {
  filters?: ProyekFilters;
}


/** Use case: ListProyekUseCase. */
export class ListProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListProyekRequest = {}) {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false };
      const data = await this.proyekRepository.findAll(filters);
      const total = await this.proyekRepository.count(filters);
      return ok({ data, total });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to list proyek'));
    }
  }
}
