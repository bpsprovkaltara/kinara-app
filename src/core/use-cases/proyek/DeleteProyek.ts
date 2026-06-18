/**
 * Modul: Use case: DeleteProyek
 * Tanggung jawab: Operasi bisnis Delete Proyek pada domain proyek.
 */

import { IProyekRepository } from '../../repositories/IProyekRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface DeleteProyekRequest {
  id: string;
}


/** Use case: DeleteProyekUseCase. */
export class DeleteProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteProyekRequest) {
    try {
      const proyek = await this.proyekRepository.findById(request.id);
      if (!proyek) return err(domainErrorFromMessage('Proyek not found'));
      if (proyek.isDeleted) return err(domainErrorFromMessage('Proyek is already deleted'));
      await this.proyekRepository.softDelete(request.id);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to delete proyek'));
    }
  }
}
