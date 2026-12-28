/**
 * Modul: Use case: ListAktivitas
 * Tanggung jawab: Operasi bisnis List Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository, AktivitasFilters } from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListAktivitasRequest {
  filters?: AktivitasFilters;
  /** Sertakan jumlah per status untuk seluruh hasil filter, bukan hanya halaman ini. */
  includeStatusCounts?: boolean;
}

/** Use case: ListAktivitasUseCase. */
export class ListAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: ListAktivitasRequest = {}) {
    try {
      const filters = { ...req.filters, includeDeleted: req.filters?.includeDeleted || false };
      const data = await this.repo.findAll(filters);
      const total = await this.repo.count(filters);
      const statusCounts = req.includeStatusCounts
        ? await this.repo.countByStatus(filters)
        : undefined;
      return ok({ data, total, statusCounts });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to list aktivitas'));
    }
  }
}
