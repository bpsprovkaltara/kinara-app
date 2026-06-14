/**
 * Modul: Use case: UpdateRKKetua
 * Tanggung jawab: Operasi bisnis Update RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, UpdateRKKetuaDTO } from '../../repositories/IRKKetuaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateRKKetuaRequest {
  id: string;
  data: UpdateRKKetuaDTO;
}


/** Use case: UpdateRKKetuaUseCase. */
export class UpdateRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateRKKetuaRequest) {
    try {
      const existing = await this.rkKetuaRepository.findById(request.id);
      if (!existing) return err(domainErrorFromMessage('RK Ketua not found'));
      if (existing.isDeleted) return err(domainErrorFromMessage('Cannot update deleted rk ketua'));

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.rkKetuaRepository.codeExists(
          existing.ikuId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return err(domainErrorFromMessage('RK Ketua code already exists'));
        }
      }

      const rkKetua = await this.rkKetuaRepository.update(request.id, request.data);
      return ok({ rkKetua });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update rk ketua'));
    }
  }
}
