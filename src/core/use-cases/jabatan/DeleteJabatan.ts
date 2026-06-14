/**
 * Modul: Use case: DeleteJabatan
 * Tanggung jawab: Operasi bisnis Delete Jabatan pada domain jabatan.
 */

import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: DeleteJabatanUseCase. */
export class DeleteJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      await this.repo.softDelete(id);
      return ok({});
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
