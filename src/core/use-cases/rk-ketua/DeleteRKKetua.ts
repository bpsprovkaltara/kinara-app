/**
 * Modul: Use case: DeleteRKKetua
 * Tanggung jawab: Operasi bisnis Delete RKKetua pada domain rk-ketua.
 */

import { IRKKetuaRepository } from '../../repositories/IRKKetuaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface DeleteRKKetuaRequest {
  id: string;
}


/** Use case: DeleteRKKetuaUseCase. */
export class DeleteRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteRKKetuaRequest) {
    try {
      const rkKetua = await this.rkKetuaRepository.findById(request.id);
      if (!rkKetua) return err(domainErrorFromMessage('RK Ketua not found'));
      if (rkKetua.isDeleted) return err(domainErrorFromMessage('RK Ketua is already deleted'));
      await this.rkKetuaRepository.softDelete(request.id);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to delete rk ketua'));
    }
  }
}
