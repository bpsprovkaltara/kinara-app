/**
 * Modul: Use case: BulkCreateAktivitas
 * Tanggung jawab: Operasi bisnis Bulk Create Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
} from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface BulkCreateAktivitasRequest {
  tasks: CreateAktivitasDTO[];
}

/** Use case: BulkCreateAktivitasUseCase. */
export class BulkCreateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: BulkCreateAktivitasRequest) {
    try {
      const data = await this.repo.createMany(req.tasks);
      return ok({ data });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to bulk create aktivitas'));
    }
  }
}
