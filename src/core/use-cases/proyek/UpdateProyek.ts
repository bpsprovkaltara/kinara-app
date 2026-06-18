/**
 * Modul: Use case: UpdateProyek
 * Tanggung jawab: Operasi bisnis Update Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository, UpdateProyekDTO } from '../../repositories/IProyekRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateProyekRequest {
  id: string;
  data: UpdateProyekDTO;
}


/** Use case: UpdateProyekUseCase. */
export class UpdateProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateProyekRequest) {
    try {
      const existing = await this.proyekRepository.findById(request.id);
      if (!existing) return err(domainErrorFromMessage('Proyek not found'));
      if (existing.isDeleted) return err(domainErrorFromMessage('Cannot update deleted proyek'));

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.proyekRepository.codeExists(
          existing.rkKetuaId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return err(domainErrorFromMessage('Proyek code already exists'));
        }
      }

      const proyek = await this.proyekRepository.update(request.id, request.data);
      return ok({ proyek });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update proyek'));
    }
  }
}
