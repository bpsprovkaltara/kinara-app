/**
 * Modul: Use case: GetJabatan
 * Tanggung jawab: Operasi bisnis Get Jabatan pada domain jabatan.
 */

import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: GetJabatanUseCase. */
export class GetJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const row = await this.repo.findById(id);
      if (!row) return err(domainErrorFromMessage("Not found"));
      return ok({ jabatan: row });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
