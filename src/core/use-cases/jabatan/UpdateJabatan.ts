/**
 * Modul: Use case: UpdateJabatan
 * Tanggung jawab: Operasi bisnis Update Jabatan pada domain jabatan.
 */

import { IJabatanRepository, UpdateJabatanDTO } from '@/core/repositories/IJabatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: UpdateJabatanUseCase. */
export class UpdateJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string, data: UpdateJabatanDTO) {
    try {
      const row = await this.repo.update(id, data);
      return ok({ jabatan: row });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
