/**
 * Modul: Use case: GlobalSearch
 * Tanggung jawab: Pencarian global lintas domain (proyek, kegiatan, rkAnggota,
 *   rkKetua, tim, pegawai, aktivitas, bahan). Read-only; scope otorisasi ditentukan oleh route.
 */

import type { ISearchRepository, GlobalSearchParams } from '@/core/repositories/ISearchRepository';
import { ok, err } from '@/shared-kernel/result';
import { unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: GlobalSearchUseCase. */
export class GlobalSearchUseCase {
  constructor(private repo: ISearchRepository) {}

  /** Menjalankan pencarian global; kegagalan tak terduga dikembalikan sebagai Result error. */
  async execute(params: GlobalSearchParams) {
    try {
      return ok(await this.repo.globalSearch(params));
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to perform global search'));
    }
  }
}
