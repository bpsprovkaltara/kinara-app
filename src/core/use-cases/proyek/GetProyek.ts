/**
 * Modul: Use case: GetProyek
 * Tanggung jawab: Operasi bisnis Get Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository } from '../../repositories/IProyekRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GetProyekRequest {
  id: string;
}


/** Use case: GetProyekUseCase. */
export class GetProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetProyekRequest) {
    try {
      const proyek = await this.proyekRepository.findById(request.id);
      if (!proyek) return err(domainErrorFromMessage('Proyek not found'));
      if (proyek.isDeleted) return err(domainErrorFromMessage('Proyek not found'));
      return ok({ proyek });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to get proyek'));
    }
  }
}
