/**
 * Modul: Use case: CreateSiklusPenugasan
 * Tanggung jawab: Operasi bisnis Create Siklus Penugasan pada domain siklus-penugasan.
 */

import { ISiklusPenugasanRepository, CreateSiklusDTO } from '@/core/repositories/ISiklusPenugasanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: CreateSiklusPenugasanUseCase. */
export class CreateSiklusPenugasanUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}
  /** Menjalankan logika use case. */
  async execute(data: CreateSiklusDTO) {
    try {
      const existing = await this.repo.findOpenByTim(data.timId, data.jenis, data.startDate);
      if (existing) {
        return err(domainErrorFromMessage('Siklus untuk periode ini sudah ada'));
      }
      const siklus = await this.repo.create(data);
      return ok({ siklus });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
