/**
 * Modul: Use case: DeleteJabatan
 * Tanggung jawab: Operasi bisnis Delete Jabatan pada domain jabatan.
 */

import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';

/** Use case: DeleteJabatanUseCase. */
export class DeleteJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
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
