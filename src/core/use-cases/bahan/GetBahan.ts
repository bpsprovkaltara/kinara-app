/**
 * Modul: Use case: GetBahan
 * Tanggung jawab: Operasi bisnis Get Bahan pada domain bahan.
 */

import { IBahanRepository } from '../../repositories/IBahanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: GetBahanUseCase. */
export class GetBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  /** Menjalankan logika use case. */
  async execute(id: string) {
    const bahan = await this.repo.findById(id);
    if (!bahan) return err(domainErrorFromMessage('Bahan not found'));
    return ok({ bahan });
  }
}