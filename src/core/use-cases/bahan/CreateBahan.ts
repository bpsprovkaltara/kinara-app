/**
 * Modul: Use case: CreateBahan
 * Tanggung jawab: Operasi bisnis Create Bahan pada domain bahan.
 */

import { Bahan } from '../../entities/Bahan';
import { IBahanRepository, CreateBahanDTO } from '../../repositories/IBahanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: CreateBahanUseCase. */
export class CreateBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(req: CreateBahanDTO) {
    try {
      const bahan = await this.repo.create(req);
      return ok({ bahan });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}