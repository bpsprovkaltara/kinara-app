/**
 * Modul: Use case: ListJabatan
 * Tanggung jawab: Operasi bisnis List Jabatan pada domain jabatan.
 */

import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListJabatanUseCase. */
export class ListJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: JabatanFilters = {}) {
    try {
      const [data, total] = await Promise.all([this.repo.findAll(filters), this.repo.count(filters)]);
      return ok({ data, total });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
