/**
 * Modul: Use case: ListJabatan
 * Tanggung jawab: Operasi bisnis List Jabatan pada domain jabatan.
 */

import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';

/** Use case: ListJabatanUseCase. */
export class ListJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: JabatanFilters = {}) {
    try {
      const [data, total] = await Promise.all([this.repo.findAll(filters), this.repo.count(filters)]);
      return { success: true as const, data, total };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
