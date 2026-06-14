/**
 * Modul: Use case: ListRKAnggota
 * Tanggung jawab: Operasi bisnis List RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, RKAnggotaFilters } from '../../repositories/IRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListRKAnggotaRequest {
  filters?: RKAnggotaFilters;
}


/** Use case: ListRKAnggotaUseCase. */
export class ListRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListRKAnggotaRequest = {}) {
    try {
      const filters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };
      const data = await this.rkAnggotaRepository.findAll(filters);
      const total = await this.rkAnggotaRepository.count(filters);
      return ok({ data, total });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to list rk anggota'));
    }
  }
}
