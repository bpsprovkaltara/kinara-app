/**
 * Modul: Use case: GetJabatan
 * Tanggung jawab: Operasi bisnis Get Jabatan pada domain jabatan.
 */

import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';

/** Use case: GetJabatanUseCase. */
export class GetJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const row = await this.repo.findById(id);
      if (!row) return { success: false as const, error: "Not found" };
      return { success: true as const, jabatan: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
