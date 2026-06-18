/**
 * Modul: Use case: ListKegiatan
 * Tanggung jawab: Operasi bisnis List Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository, KegiatanFilters } from '../../repositories/IKegiatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListKegiatanRequest {
  filters?: KegiatanFilters;
}

/** Use case: ListKegiatanUseCase. */
export class ListKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: ListKegiatanRequest = {}) {
    try {
      const filters = { ...req.filters, includeDeleted: req.filters?.includeDeleted || false };
      const data = await this.repo.findAll(filters);
      const total = await this.repo.count(filters);
      return ok({ data, total });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to list kegiatan'));
    }
  }
}
