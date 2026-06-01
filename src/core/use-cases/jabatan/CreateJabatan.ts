/**
 * Modul: Use case: CreateJabatan
 * Tanggung jawab: Operasi bisnis Create Jabatan pada domain jabatan.
 */

import { IJabatanRepository, CreateJabatanDTO } from '@/core/repositories/IJabatanRepository';

/** Use case: CreateJabatanUseCase. */
export class CreateJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(req: CreateJabatanDTO) {
    try {
      const row = await this.repo.create(req);
      return { success: true as const, jabatan: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
