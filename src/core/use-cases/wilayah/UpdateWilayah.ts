/**
 * Modul: Use case: UpdateWilayah
 * Tanggung jawab: Operasi bisnis Update Wilayah pada domain wilayah.
 */

import { IWilayahRepository, UpdateWilayahDTO } from '@/core/repositories/IWilayahRepository';

/** Use case: UpdateWilayahUseCase. */
export class UpdateWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string, data: UpdateWilayahDTO) {
    try {
      const row = await this.repo.update(id, data);
      return { success: true as const, wilayah: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
