/**
 * Modul: Use case: ListLaporanBulanan
 * Tanggung jawab: Daftar laporan bulanan dengan filter dan paginasi.
 */

import { ILaporanBulananRepository, LaporanBulananFilters } from '@/core/repositories/ILaporanBulananRepository';

/** Use case: ListLaporanBulananUseCase. */
export class ListLaporanBulananUseCase {
  constructor(private repo: ILaporanBulananRepository) {}

  /** Menjalankan logika use case. */
  async execute(filters: LaporanBulananFilters = {}) {
    try {
      const [data, total] = await Promise.all([
        this.repo.findAll(filters),
        this.repo.count(filters),
      ]);
      return { success: true as const, data, total };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Gagal memuat laporan' };
    }
  }
}
