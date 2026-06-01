/**
 * Modul: Use case: ListProyek
 * Tanggung jawab: Operasi bisnis List Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository, ProyekFilters } from '../../repositories/IProyekRepository';

export interface ListProyekRequest {
  filters?: ProyekFilters;
}

export interface ListProyekResponse {
  success: boolean;
  data: Proyek[];
  total: number;
  error?: string;
}

/** Use case: ListProyekUseCase. */
export class ListProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListProyekRequest = {}): Promise<ListProyekResponse> {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false };
      const data = await this.proyekRepository.findAll(filters);
      const total = await this.proyekRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return { success: false, data: [], total: 0, error: error instanceof Error ? error.message : 'Failed to list proyek' };
    }
  }
}
