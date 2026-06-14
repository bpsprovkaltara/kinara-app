/**
 * Modul: Use case: ListAnggotaTim
 * Tanggung jawab: Operasi bisnis List Anggota Tim pada domain tim.
 */

import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository, AnggotaTimFilters } from '../../repositories/IAnggotaTimRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListAnggotaTimRequest {
  filters?: AnggotaTimFilters;
}


/** Use case: ListAnggotaTimUseCase. */
export class ListAnggotaTimUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListAnggotaTimRequest = {}) {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false } as AnggotaTimFilters;
      const data = await this.anggotaTimRepository.findAll(filters);
      const total = await this.anggotaTimRepository.count(filters);
      return ok({ data, total });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to list anggota tim'));
    }
  }
}
