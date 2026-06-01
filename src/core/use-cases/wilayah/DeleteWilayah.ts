/**
 * Modul: Use case: DeleteWilayah
 * Tanggung jawab: Operasi bisnis Delete Wilayah pada domain wilayah.
 */

import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';

/** Use case: DeleteWilayahUseCase. */
export class DeleteWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      await this.repo.softDelete(id);
      return { success: true as const };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
