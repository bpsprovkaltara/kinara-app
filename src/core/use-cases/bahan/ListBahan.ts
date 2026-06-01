/**
 * Modul: Use case: ListBahan
 * Tanggung jawab: Operasi bisnis List Bahan pada domain bahan.
 */

import { IBahanRepository, BahanFilters } from '../../repositories/IBahanRepository';

/** Use case: ListBahanUseCase. */
export class ListBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: BahanFilters = {}) {
    try {
      const [data, total] = await Promise.all([
        this.repo.findAll(filters),
        this.repo.count(filters),
      ]);
      return { success: true as const, data, total };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}