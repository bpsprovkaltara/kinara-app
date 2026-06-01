/**
 * Modul: Use case: UpdateBahan
 * Tanggung jawab: Operasi bisnis Update Bahan pada domain bahan.
 */

import { IBahanRepository, UpdateBahanDTO } from '../../repositories/IBahanRepository';

/** Use case: UpdateBahanUseCase. */
export class UpdateBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string, data: UpdateBahanDTO) {
    try {
      const bahan = await this.repo.update(id, data);
      return { success: true as const, bahan };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}