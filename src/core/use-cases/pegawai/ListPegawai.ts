/**
 * Use Case: List Pegawai
 *
 * Business logic for listing pegawai with filters and pagination.
 */

import { Pegawai } from '../../entities/Pegawai';
import { IPegawaiRepository, PegawaiFilters } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListPegawaiRequest {
  filters?: PegawaiFilters;
}


/** Use case: ListPegawaiUseCase. */
export class ListPegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListPegawaiRequest = {}) {
    try {
      const filters: PegawaiFilters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };

      const data = await this.pegawaiRepository.findAll(filters);
      const total = await this.pegawaiRepository.count(filters);

      return ok({ data, total });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal mengambil daftar pegawai'));
    }
  }
}
