/**
 * Modul: Use case: ListSiklusPenugasan
 * Tanggung jawab: Operasi bisnis List Siklus Penugasan pada domain siklus-penugasan.
 */

import { ISiklusPenugasanRepository, SiklusFilters } from '@/core/repositories/ISiklusPenugasanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListSiklusPenugasanUseCase. */
export class ListSiklusPenugasanUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}
  /** Menjalankan logika use case. */
  async execute(filters: SiklusFilters = {}) {
    try {
      const [data, total] = await Promise.all([
        this.repo.findAll(filters),
        this.repo.count(filters),
      ]);
      return ok({ data, total });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
