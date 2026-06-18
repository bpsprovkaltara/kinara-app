/**
 * Modul: Use case: CreateJabatan
 * Tanggung jawab: Operasi bisnis Create Jabatan pada domain jabatan.
 */

import { IJabatanRepository, CreateJabatanDTO } from '@/core/repositories/IJabatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: CreateJabatanUseCase. */
export class CreateJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  /** Menjalankan logika use case. */
  async execute(req: CreateJabatanDTO) {
    try {
      const row = await this.repo.create(req);
      return ok({ jabatan: row });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
