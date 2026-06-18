/**
 * Modul: Use case: CreateWilayah
 * Tanggung jawab: Operasi bisnis Create Wilayah pada domain wilayah.
 */

import { IWilayahRepository, CreateWilayahDTO } from '@/core/repositories/IWilayahRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: CreateWilayahUseCase. */
export class CreateWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(req: CreateWilayahDTO) {
    try {
      const row = await this.repo.create(req);
      return ok({ wilayah: row });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
