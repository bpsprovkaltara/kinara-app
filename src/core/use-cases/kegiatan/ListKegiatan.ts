/**
 * Modul: Use case: ListKegiatan
 * Tanggung jawab: Operasi bisnis List Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository, KegiatanFilters } from '../../repositories/IKegiatanRepository';

export interface ListKegiatanRequest {
  filters?: KegiatanFilters;
}
export interface ListKegiatanResponse {
  success: boolean;
  data: Kegiatan[];
  total: number;
  error?: string;
}

/** Use case: ListKegiatanUseCase. */
export class ListKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: ListKegiatanRequest = {}): Promise<ListKegiatanResponse> {
    try {
      const filters = { ...req.filters, includeDeleted: req.filters?.includeDeleted || false };
      const data = await this.repo.findAll(filters);
      const total = await this.repo.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list kegiatan',
      };
    }
  }
}
