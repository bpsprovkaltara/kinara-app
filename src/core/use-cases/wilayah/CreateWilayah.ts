/**
 * Modul: Use case: CreateWilayah
 * Tanggung jawab: Operasi bisnis Create Wilayah pada domain wilayah.
 */

import { IWilayahRepository, CreateWilayahDTO } from '@/core/repositories/IWilayahRepository';

/** Use case: CreateWilayahUseCase. */
export class CreateWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(req: CreateWilayahDTO) {
    try {
      const row = await this.repo.create(req);
      return { success: true as const, wilayah: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
