/**
 * Modul: Use case: CreateBahan
 * Tanggung jawab: Operasi bisnis Create Bahan pada domain bahan.
 */

import { Bahan } from '../../entities/Bahan';
import { IBahanRepository, CreateBahanDTO } from '../../repositories/IBahanRepository';

/** Use case: CreateBahanUseCase. */
export class CreateBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(req: CreateBahanDTO) {
    try {
      const bahan = await this.repo.create(req);
      return { success: true as const, bahan };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}