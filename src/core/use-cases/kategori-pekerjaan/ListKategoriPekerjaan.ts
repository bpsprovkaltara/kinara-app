/**
 * Modul: Use case: ListKategoriPekerjaan
 * Tanggung jawab: Operasi bisnis List Kategori Pekerjaan pada domain kategori-pekerjaan.
 */

import { IKategoriPekerjaanRepository, KategoriPekerjaanFilters } from '@/core/repositories/IKategoriPekerjaanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListKategoriPekerjaanUseCase. */
export class ListKategoriPekerjaanUseCase {
  constructor(private repo: IKategoriPekerjaanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: KategoriPekerjaanFilters = {}) {
    try {
      const data = await this.repo.findAll({ ...filters, isActive: filters.isActive ?? true });
      return ok({ data });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
