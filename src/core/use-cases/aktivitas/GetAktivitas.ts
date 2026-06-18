/**
 * Modul: Use case: GetAktivitas
 * Tanggung jawab: Operasi bisnis Get Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository } from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GetAktivitasRequest {
  id: string;
}

/** Use case: GetAktivitasUseCase. */
export class GetAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: GetAktivitasRequest) {
    try {
      const aktivitas = await this.repo.findById(req.id);
      if (!aktivitas || aktivitas.isDeleted) {
        return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      }
      return ok({ aktivitas });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to get aktivitas'));
    }
  }
}
