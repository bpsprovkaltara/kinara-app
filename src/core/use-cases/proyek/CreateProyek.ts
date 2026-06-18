/**
 * Modul: Use case: CreateProyek
 * Tanggung jawab: Operasi bisnis Create Proyek pada domain proyek.
 */

import { Proyek } from '../../entities/Proyek';
import { IProyekRepository, CreateProyekDTO } from '../../repositories/IProyekRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreateProyekRequest {
  rkKetuaId: string;
  picId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  sortOrder?: number;
}


/** Use case: CreateProyekUseCase. */
export class CreateProyekUseCase {
  constructor(private proyekRepository: IProyekRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateProyekRequest) {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.proyekRepository.codeExists(
          request.rkKetuaId,
          request.code
        );
        if (codeExists) {
          return err(domainErrorFromMessage('Proyek code already exists in this RK Ketua'));
        }
      }

      if (request.startDate && request.endDate && request.startDate > request.endDate) {
        return err(domainErrorFromMessage('Start date must be before end date'));
      }

      const proyek = await this.proyekRepository.create(request);
      return ok({ proyek });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to create proyek'));
    }
  }
}
