/**
 * Modul: Use case: DeleteBahan
 * Tanggung jawab: Operasi bisnis Delete Bahan pada domain bahan.
 */

import { IBahanRepository } from '../../repositories/IBahanRepository';

/** Use case: DeleteBahanUseCase. */
export class DeleteBahanUseCase {
  constructor(private repo: IBahanRepository) {}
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