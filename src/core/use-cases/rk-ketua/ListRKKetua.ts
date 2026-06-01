/**
 * Modul: Use case: ListRKKetua
 * Tanggung jawab: Operasi bisnis List RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, RKKetuaFilters } from '../../repositories/IRKKetuaRepository';

export interface ListRKKetuaRequest {
  filters?: RKKetuaFilters;
}

export interface ListRKKetuaResponse {
  success: boolean;
  data: RKKetua[];
  total: number;
  error?: string;
}

/** Use case: ListRKKetuaUseCase. */
export class ListRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListRKKetuaRequest = {}): Promise<ListRKKetuaResponse> {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false };
      const data = await this.rkKetuaRepository.findAll(filters);
      const total = await this.rkKetuaRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return { success: false, data: [], total: 0, error: error instanceof Error ? error.message : 'Failed to list rk ketua' };
    }
  }
}
