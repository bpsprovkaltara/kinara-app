/**
 * Modul: Use case: GetBahan
 * Tanggung jawab: Operasi bisnis Get Bahan pada domain bahan.
 */

import { IBahanRepository } from '../../repositories/IBahanRepository';

/** Use case: GetBahanUseCase. */
export class GetBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    const bahan = await this.repo.findById(id);
    if (!bahan) return { success: false as const, error: 'Bahan not found' };
    return { success: true as const, bahan };
  }
}