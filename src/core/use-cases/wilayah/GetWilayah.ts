/**
 * Modul: Use case: GetWilayah
 * Tanggung jawab: Operasi bisnis Get Wilayah pada domain wilayah.
 */

import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: GetWilayahUseCase. */
export class GetWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const row = await this.repo.findById(id);
      if (!row) return err(domainErrorFromMessage("Not found"));
      return ok({ wilayah: row });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
