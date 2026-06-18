/**
 * Modul: Use case: UpdateWilayah
 * Tanggung jawab: Operasi bisnis Update Wilayah pada domain wilayah.
 */

import { IWilayahRepository, UpdateWilayahDTO } from '@/core/repositories/IWilayahRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: UpdateWilayahUseCase. */
export class UpdateWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string, data: UpdateWilayahDTO) {
    try {
      const row = await this.repo.update(id, data);
      return ok({ wilayah: row });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
