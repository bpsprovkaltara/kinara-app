/**
 * Modul: Use case: ListAnggotaTim
 * Tanggung jawab: Operasi bisnis List Anggota Tim pada domain tim.
 */

import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository, AnggotaTimFilters } from '../../repositories/IAnggotaTimRepository';

export interface ListAnggotaTimRequest {
  filters?: AnggotaTimFilters;
}

export interface ListAnggotaTimResponse {
  success: boolean;
  data: AnggotaTim[];
  total: number;
  error?: string;
}

/** Use case: ListAnggotaTimUseCase. */
export class ListAnggotaTimUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListAnggotaTimRequest = {}): Promise<ListAnggotaTimResponse> {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false } as AnggotaTimFilters;
      const data = await this.anggotaTimRepository.findAll(filters);
      const total = await this.anggotaTimRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return { success: false, data: [], total: 0, error: error instanceof Error ? error.message : 'Failed to list anggota tim' };
    }
  }
}
