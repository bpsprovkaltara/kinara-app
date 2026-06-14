/**
 * Modul: Use case: DeleteAktivitas
 * Tanggung jawab: Operasi bisnis Delete Aktivitas pada domain aktivitas.
 */

import { IAktivitasRepository } from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface DeleteAktivitasRequest {
  id: string;
}

/** Use case: DeleteAktivitasUseCase. */
export class DeleteAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: DeleteAktivitasRequest) {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      }
      await this.repo.softDelete(req.id);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to delete aktivitas'));
    }
  }
}
