/**
 * Use Case: List Pegawai
 *
 * Business logic for listing pegawai with filters and pagination.
 */

import { Pegawai } from '../../entities/Pegawai';
import { IPegawaiRepository, PegawaiFilters } from '../../repositories/IPegawaiRepository';

export interface ListPegawaiRequest {
  filters?: PegawaiFilters;
}

export interface ListPegawaiResponse {
  success: boolean;
  data: Pegawai[];
  total: number;
  error?: string;
}

/** Use case: ListPegawaiUseCase. */
export class ListPegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListPegawaiRequest = {}): Promise<ListPegawaiResponse> {
    try {
      const filters: PegawaiFilters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };

      const data = await this.pegawaiRepository.findAll(filters);
      const total = await this.pegawaiRepository.count(filters);

      return {
        success: true,
        data,
        total,
      };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Gagal mengambil daftar pegawai',
      };
    }
  }
}
