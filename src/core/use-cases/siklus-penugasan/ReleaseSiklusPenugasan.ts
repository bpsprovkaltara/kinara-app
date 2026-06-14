/**
 * Modul: Use case: ReleaseSiklusPenugasan
 * Tanggung jawab: Operasi bisnis Release Siklus Penugasan pada domain siklus-penugasan.
 */

import { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ReleaseSiklusPenugasanUseCase. */
export class ReleaseSiklusPenugasanUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}
  /** Menjalankan logika use case. */
  async execute(siklusId: string, releasedById: string | null) {
    try {
      const siklus = await this.repo.findById(siklusId);
      if (!siklus) return err(domainErrorFromMessage('Siklus tidak ditemukan'));
      const released = siklus.release(releasedById);
      const saved = await this.repo.save(released);
      return ok({ siklus: saved });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
