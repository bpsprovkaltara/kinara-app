/**
 * Modul: Use case: DeleteWilayah
 * Tanggung jawab: Operasi bisnis Delete Wilayah pada domain wilayah.
 */

import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: DeleteWilayahUseCase. */
export class DeleteWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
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
