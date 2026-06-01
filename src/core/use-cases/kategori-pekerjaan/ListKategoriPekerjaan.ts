/**
 * Modul: Use case: ListKategoriPekerjaan
 * Tanggung jawab: Operasi bisnis List Kategori Pekerjaan pada domain kategori-pekerjaan.
 */

import { IKategoriPekerjaanRepository, KategoriPekerjaanFilters } from '@/core/repositories/IKategoriPekerjaanRepository';

/** Use case: ListKategoriPekerjaanUseCase. */
export class ListKategoriPekerjaanUseCase {
  constructor(private repo: IKategoriPekerjaanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: KategoriPekerjaanFilters = {}) {
    try {
      const data = await this.repo.findAll({ ...filters, isActive: filters.isActive ?? true });
      return { success: true as const, data };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
